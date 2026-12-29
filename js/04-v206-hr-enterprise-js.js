if(!Array.isArray(state.hrProRequests))state.hrProRequests=[];if(!Array.isArray(state.hrRecruitmentRequisitions))state.hrRecruitmentRequisitions=[];if(!Array.isArray(state.hrRecognition))state.hrRecognition=[];if(!Array.isArray(state.hrOffboardingCases))state.hrOffboardingCases=[];if(!state.hrProSettings || typeof state.hrProSettings!=='object')state.hrProSettings={workdayHours:8,monthlyReviewDay:25,probationDefaultMonths:3};const HR_PRO_REQUESTS={annual_leave:{label:'إجازة سنوية',category:'leave',route:['المدير المباشر','الموارد البشرية'],description:'طلب إجازة سنوية من رصيد الموظف'},hourly_leave:{label:'إجازة ساعية / إذن خروج',category:'leave',route:['المدير المباشر','الموارد البشرية'],description:'إذن خروج أو إجازة بالساعات'},sick_leave:{label:'إجازة مرضية',category:'leave',route:['الموارد البشرية'],description:'إجازة مرضية مع إمكانية إرفاق تقرير'},attendance_correction:{label:'تصحيح حضور / انصراف',category:'attendance',route:['المدير المباشر','الموارد البشرية'],description:'تصحيح وقت الدوام أو نسيان البصمة'},advance:{label:'طلب سلفة',category:'finance',route:['المدير المباشر','الموارد البشرية','المحاسبة'],description:'سلفة مالية على الراتب'},salary_certificate:{label:'شهادة راتب / تعريف',category:'service',route:['الموارد البشرية'],description:'إصدار شهادة راتب أو تعريف بالعمل'},document_update:{label:'تحديث بيانات أو وثيقة',category:'service',route:['الموارد البشرية'],description:'تحديث هوية، جواز، عنوان أو بيانات'},recruitment:{label:'طلب توظيف',category:'talent',route:['الموارد البشرية','الإدارة'],description:'فتح احتياج وظيفي جديد'},promotion:{label:'ترقية',category:'action',route:['الموارد البشرية','الإدارة','المحاسبة'],description:'ترقية أو تغيير مسمى وظيفي'},transfer:{label:'نقل موظف',category:'action',route:['الموارد البشرية','مدير القسم الحالي','مدير القسم الجديد'],description:'نقل الموظف بين الأقسام'},secondment:{label:'انتداب / مهمة عمل',category:'action',route:['المدير المباشر','الموارد البشرية'],description:'انتداب الموظف لمهمة أو موقع'},reward:{label:'مكافأة',category:'finance',route:['الموارد البشرية','الإدارة','المحاسبة'],description:'مكافأة مالية أو تقديرية'},deduction:{label:'خصم',category:'finance',route:['الموارد البشرية','الإدارة','المحاسبة'],description:'طلب خصم مع توثيق السبب'},warning:{label:'إنذار / لفت نظر',category:'action',route:['الموارد البشرية'],description:'إجراء وظيفي موثق'},appreciation:{label:'تقدير موظف',category:'recognition',route:['الموارد البشرية'],description:'تسجيل تقدير أو إشادة رسمية'},star_month:{label:'نجم الشهر',category:'recognition',route:['الموارد البشرية','الإدارة'],description:'ترشيح واعتماد نجم الشهر'},termination:{label:'إنهاء خدمة',category:'offboarding',route:['الموارد البشرية','الإدارة','اللوجستيات','المحاسبة'],description:'بدء إجراءات إنهاء الخدمة والتصفية'}
};
HR_PRO_REQUESTS.profile_photo_change={label:'طلب تغيير صورة الحساب',category:'service',route:['الموارد البشرية'],description:'طلب اعتماد صورة الحساب الجديدة'};
function hrProMarkNav(view){document.querySelectorAll('#hrProNav button').forEach(b=>b.classList.toggle('active',b.dataset.hrView===view));}
function hrProHideLegacy(){['hrAppContent','hrStaffConfigContent','hrStandaloneContent'].forEach(id=>{const el=document.getElementById(id);if(el)el.style.display='none'});const pro=document.getElementById('hrProContent');if(pro)pro.style.display='block';}
function hrProCurrentProfile(){const names=[currentUserDisplayName(),currentUser.username].map(v=>String(v||'').trim()).filter(Boolean);return(state.staffProfiles||[]).find(p=>names.some(n=>String(p.name||'').trim()===n || String(p.email||'').trim()===n))||null;}
function hrProRequestStatusLabel(r){return r.status==='approved'?'معتمد':r.status==='rejected'?'مرفوض':r.status==='cancelled'?'ملغي':'قيد الإجراء'}
function hrProRequestStage(r){if(r.status!=='pending')return hrProRequestStatusLabel(r);return r.pendingApprovalStage||(r.route||[])[Number(r.stageIndex)||0]||'الموارد البشرية'}
function hrProRequestClass(r){return r.status==='approved'?'approved':r.status==='rejected'?'rejected':'pending'}
function hrProTypeLabel(type){return HR_PRO_REQUESTS[type]?.label||type||'طلب'}
function hrProSystemCaption(text,english){return window.MoshLanguage?.markup(text,english)??esc(text);}
function hrProRouteHtml(r){
 const effectiveStage=r.status==='pending'?r.pendingApprovalStage:null;
 const route=effectiveStage?[effectiveStage]:r.route||[];
 const stage=effectiveStage?0:Number(r.stageIndex)||0;
 return `<div class="hr-pro-route">${route.map((label,i)=>`<span class="${i<stage?'done':i===stage&&r.status==='pending'?'current':''}">${hrProSystemCaption(label)}</span>`).join('')}</div>`;
}
function hrProPendingFor(target){return(state.hrProRequests||[]).filter(r=>r.status==='pending'&&hrProRequestStage(r)===target).length}
async function hrProSaveAndRefresh(view='dashboard'){try{await save();}catch(_){return false;}hrProUpdateEmployeeServiceStatus();if(document.getElementById('hrApp')?.classList.contains('active'))openHRPro(view);return true}
function openHRPro(view='dashboard',btn=null){hrProHideLegacy();hrProMarkNav(view);if(btn)hrProMarkNav(btn.dataset.hrView||view);const host=document.getElementById('hrProContent');if(!host)return;document.getElementById('crumb').innerHTML='<b><span data-mosh-language-label="Human Resources"><span data-mosh-arabic-source>قسم الموارد البشرية</span></span></b> / '+({dashboard:'الرئيسية',employees:'الموظفون',attendance:'الدوام والإجازات',requests:'الطلبات',recruitment:'التوظيف',performance:'الأداء والتطوير',documents:'العقود والوثائق',actions:'الإجراءات الوظيفية',offboarding:'إنهاء الخدمة',reports:'التقارير والإعدادات'}[view]||'الموارد البشرية');const renders={dashboard:hrProDashboardHtml,employees:hrProEmployeesHtml,attendance:hrProAttendanceHtml,requests:hrProRequestsHtml,recruitment:hrProRecruitmentHtml,performance:hrProPerformanceHtml,documents:hrProDocumentsHtml,actions:hrProActionsHtml,offboarding:hrProOffboardingHtml,reports:hrProReportsHtml};host.innerHTML=(renders[view]||hrProDashboardHtml)();}
function hrProDashboardHtml(){const all=state.staffProfiles||[],active=all.filter(isStaffAssignable),pending=(state.hrProRequests||[]).filter(r=>r.status==='pending');const alerts=typeof hrBuildAlerts==='function'?hrBuildAlerts(all):[];const expiring=alerts.filter(a=>a.icon==='🪪'||a.icon==='📄'||a.icon==='⏳').length;const attendanceIssues=active.reduce((n,p)=>n+(p.delayRecords||[]).filter(x=>x.status!=='resolved').length,0);const openings=(state.hrRecruitmentRequisitions||[]).filter(x=>x.status!=='closed').length;const reviewPending=active.filter(p=>!(p.evaluationRecords||[]).some(e=>String(e.date||'').startsWith(String(new Date().getFullYear())))).length;const depts={};active.forEach(p=>{depts[p.department||'غير محدد']=(depts[p.department||'غير محدد']||0)+1});const priority=[...alerts.slice(0,6),...pending.slice(0,4).map(r=>({icon:'✓',title:hrProTypeLabel(r.type)+' — '+r.employeeName,text:'بانتظار '+hrProRequestStage(r),level:'warn'}))].slice(0,8);return `<div class="hr-pro-shell">
  <div class="hr-pro-hero"><div><div class="muted">MOSH PEOPLE OPERATIONS</div><h2><span data-mosh-language-label="HR Center"><span data-mosh-arabic-source>مركز الموارد البشرية</span></span></h2><p><span data-mosh-language-label="Manage the employee lifecycle, requests, attendance, talent, performance, and compliance in one place."><span data-mosh-arabic-source>إدارة دورة حياة الموظف، الطلبات، الحضور، المواهب، الأداء والامتثال من مكان واحد.</span></span></p></div><div class="hr-pro-hero-actions"><button class="btn primary" onclick="hrProOpenRequestForm('recruitment','hr')"><span data-mosh-language-label="Recruitment Request"><span data-mosh-arabic-source>طلب توظيف</span></span></button><button class="btn" onclick="hrProOpenRequestForm('star_month','hr')"><span data-mosh-language-label="Nominate Employee of the Month"><span data-mosh-arabic-source>ترشيح نجم الشهر</span></span></button><button class="btn" onclick="openStaffWorkflowConfig();hrProMarkNav('employees')"><span data-mosh-language-label="Add or Edit Employee"><span data-mosh-arabic-source>إضافة / تعديل موظف</span></span></button></div></div>
  <div class="hr-pro-kpis">
   ${hrProKpi('الموظفون النشطون',active.length,'القوة العاملة الحالية')}
   ${hrProKpi('طلبات قيد الإجراء',pending.length,'عبر جميع المسارات')}
   ${hrProKpi('عقود ووثائق قريبة',expiring,'تحتاج متابعة')}
   ${hrProKpi('شواغر مفتوحة',openings,'طلبات التوظيف الفعالة')}
   ${hrProKpi('ملاحظات دوام',attendanceIssues,'تأخير أو تصحيح')}
   ${hrProKpi('تقييمات مطلوبة',reviewPending,'للدورة الحالية')}
  </div>
  <div class="hr-pro-grid">
   <div class="hr-pro-card"><div class="hr-pro-card-head"><b><span data-mosh-language-label="Current HR Priorities"><span data-mosh-arabic-source>أولويات HR الآن</span></span></b><button class="btn" onclick="openHRPro('requests')"><span data-mosh-language-label="All Requests"><span data-mosh-arabic-source>كل الطلبات</span></span></button></div><div class="hr-pro-card-body">${priority.length?priority.map(x=>`<div class="hr-pro-priority"><div class="hr-pro-priority-icon">${x.icon||'•'}</div><div><b>${esc(x.title||'')}</b><small>${esc(x.text||'')}</small></div><span class="hr-pro-stage pending"><span data-mosh-language-label="Follow Up"><span data-mosh-arabic-source>متابعة</span></span></span></div>`).join(''):'<div class="hr-pro-empty"><span data-mosh-language-label="There are no urgent items."><span data-mosh-arabic-source>لا يوجد عناصر عاجلة حالياً.</span></span></div>'}</div></div>
   <div class="hr-pro-card"><div class="hr-pro-card-head"><b><span data-mosh-language-label="Employee Breakdown"><span data-mosh-arabic-source>توزيع الموظفين</span></span></b><span class="muted"><span data-mosh-language-label="By Department"><span data-mosh-arabic-source>حسب القسم</span></span></span></div><div class="hr-pro-card-body"><div class="hr-pro-dept-grid">${Object.entries(depts).sort((a,b)=>b[1]-a[1]).slice(0,12).map(([d,n])=>`<div class="hr-pro-dept"><b>${esc(d)}</b><span>${n}</span></div>`).join('')||'<div class="hr-pro-empty"><span data-mosh-language-label="Add employee profiles to see the breakdown."><span data-mosh-arabic-source>أضف ملفات الموظفين ليظهر التوزيع.</span></span></div>'}</div></div></div>
  </div>
  <div class="hr-pro-card"><div class="hr-pro-card-head"><b><span data-mosh-language-label="System Integration"><span data-mosh-arabic-source>الربط مع المنظومة</span></span></b><span class="muted"><span data-mosh-language-label="Each action is routed to the appropriate team without re-entering the data."><span data-mosh-arabic-source>كل إجراء ينتقل للجهة المعنية بدون إعادة إدخال البيانات</span></span></span></div><div class="hr-pro-card-body"><div class="hr-pro-integration-grid">
   ${hrProIntegration('الإدارة',hrProPendingFor('الإدارة'),'توظيف، ترقية، مكافآت، إنهاء خدمة وقرارات استثنائية')}
   ${hrProIntegration('المحاسبة',hrProPendingFor('المحاسبة'),'سلف، مكافآت، خصومات وآثار مالية على الموظف')}
   ${hrProIntegration('اللوجستيات',hrProPendingFor('اللوجستيات'),'تصفية عهد وأجهزة وسيارات عند النقل أو إنهاء الخدمة')}
   ${hrProIntegration('مدراء الأقسام',hrProPendingFor('المدير المباشر'),'إجازات، دوام، أداء وطلبات الفريق')}
  </div></div></div>
  <div class="hr-pro-card"><div class="hr-pro-card-head"><b><span data-mosh-language-label="Quick Actions"><span data-mosh-arabic-source>إجراءات سريعة</span></span></b><span class="muted"><span data-mosh-language-label="Frequently Used Actions"><span data-mosh-arabic-source>أكثر العمليات استخداماً</span></span></span></div><div class="hr-pro-card-body"><div class="hr-pro-actions-grid">
   ${hrProAction('إجازة / إذن','سنوية، مرضية أو ساعية',"hrProOpenRequestForm('annual_leave','hr')")}
   ${hrProAction('إجراء وظيفي','ترقية، نقل، انتداب أو إنذار',"openHRPro('actions')")}
   ${hrProAction('توظيف','فتح شاغر ومتابعة المرشحين',"openHRPro('recruitment')")}
   ${hrProAction('إنهاء خدمة','تصفية HR + لوجستيات + محاسبة',"openHRPro('offboarding')")}
  </div></div></div>
 </div>`;}
function hrProKpi(title,value,description,{englishTitle,englishDescription}={}){
 return `<div class="hr-pro-kpi"><div class="k">${hrProSystemCaption(title,englishTitle)}</div><div class="v">${value}</div><div class="s">${hrProSystemCaption(description,englishDescription)}</div></div>`;
}
function hrProIntegration(title,count,text){return `<div class="hr-pro-integration"><div class="count">${count}</div><b>${title}</b><span>${text}</span></div>`}
function hrProAction(title,text,onclick){return `<button class="hr-pro-action" onclick="${onclick}"><b>${hrProSystemCaption(title)}</b><span>${hrProSystemCaption(text)}</span></button>`}
function hrProEmployeesHtml(){const all=(state.staffProfiles||[]).slice().sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),'ar'));return `<div class="hr-pro-shell"><div class="hr-pro-hero"><div><div class="muted">EMPLOYEE MASTER DATA</div><h2><span data-mosh-language-label="Employees"><span data-mosh-arabic-source>الموظفون</span></span></h2><p><span data-mosh-language-label="The unified employee profile is the central record for departments, requests, assigned assets, and reports."><span data-mosh-arabic-source>الملف الموحد للموظف هو المصدر الأساسي لكل الأقسام والطلبات والعهد والتقارير.</span></span></p></div><div class="hr-pro-hero-actions"><button class="btn primary" onclick="openStaffWorkflowConfig();hrProMarkNav('employees')"><span data-mosh-language-label="Manage Employee Profiles"><span data-mosh-arabic-source>إدارة ملفات الموظفين</span></span></button></div></div>
 <div class="hr-pro-toolbar"><input class="search" id="hrProEmployeeSearch" placeholder="بحث بالاسم، القسم أو المسمى" oninput="hrProFilterEmployees()" data-mosh-language-attributes="{&quot;placeholder&quot;:[&quot;بحث بالاسم، القسم أو المسمى&quot;,&quot;Search by name, department, or job title&quot;]}"><div class="hr-pro-toolbar-actions"><span class="muted">${all.length} <span data-mosh-language-label="File"><span data-mosh-arabic-source>ملف</span></span></span></div></div>
 <div class="hr-pro-table-wrap"><table class="hr-pro-table"><thead><tr><th><span data-mosh-language-label="Employee"><span data-mosh-arabic-source>الموظف</span></span></th><th><span data-mosh-language-label="Department"><span data-mosh-arabic-source>القسم</span></span></th><th><span data-mosh-language-label="Job Title"><span data-mosh-arabic-source>المسمى</span></span></th><th><span data-mosh-language-label="Direct Manager"><span data-mosh-arabic-source>المدير المباشر</span></span></th><th><span data-mosh-language-label="Work Type"><span data-mosh-arabic-source>نوع العمل</span></span></th><th><span data-mosh-language-label="Status"><span data-mosh-arabic-source>الحالة</span></span></th><th><span data-mosh-language-label="Annual Leave Balance"><span data-mosh-arabic-source>رصيد السنوية</span></span></th></tr></thead><tbody id="hrProEmployeeRows">${all.map(hrProEmployeeRow).join('')||'<tr><td colspan="7"><div class="hr-pro-empty"><span data-mosh-language-label="No employees yet."><span data-mosh-arabic-source>لا يوجد موظفون بعد.</span></span></div></td></tr>'}</tbody></table></div></div>`;}
function hrProEmployeeRow(p){const bal=typeof hrLeaveBalance==='function'?hrLeaveBalance(p,'annual'):{available:0};return `<tr data-search="${esc((p.name+' '+(p.department||'')+' '+(p.jobTitle||'')).toLowerCase())}"><td><div class="hr-pro-person"><div class="hr-pro-avatar">${esc(String(p.name||'م').charAt(0))}</div><div><b>${esc(p.name||'—')}</b><small>${esc(p.employeeNo||'')}</small></div></div></td><td>${esc(p.department||'—')}</td><td>${esc(p.jobTitle||'—')}</td><td>${esc(getStaffDirectManagerName(p)||'—')}</td><td>${esc(p.employmentType||'—')}</td><td><span class="hr-pro-stage ${isStaffAssignable(p)?'approved':''}">${esc(typeof staffStatusLabel==='function'?staffStatusLabel(p):(p.active===false?'غير نشط':'نشط'))}</span></td><td>${window.MoshLanguage?.markup((bal.available??0)+' يوم',(bal.available??0)+(Number(bal.available??0)===1?' day':' days'))??((bal.available??0)+' يوم')}</td></tr>`}
function hrProFilterEmployees(){const q=String(document.getElementById('hrProEmployeeSearch')?.value||'').trim().toLowerCase();document.querySelectorAll('#hrProEmployeeRows tr[data-search]').forEach(tr=>tr.style.display=!q||tr.dataset.search.includes(q)?'':'none')}
function hrProAttendanceHtml(){const profiles=state.staffProfiles||[],pending=(state.hrProRequests||[]).filter(r=>r.status==='pending'&&['annual_leave','hourly_leave','sick_leave','attendance_correction'].includes(r.type));const annualTotal=profiles.filter(isStaffAssignable).reduce((n,p)=>n+(typeof hrLeaveBalance==='function'?Number(hrLeaveBalance(p,'annual').available||0):0),0);const delays=profiles.reduce((n,p)=>n+(p.delayRecords||[]).length,0),att=profiles.reduce((n,p)=>n+(p.attendanceRecords||[]).length,0);return `<div class="hr-pro-shell"><div class="hr-pro-hero"><div><div class="muted">TIME & LEAVE</div><h2><span data-mosh-language-label="Attendance and Leave"><span data-mosh-arabic-source>الدوام والإجازات</span></span></h2><p><span data-mosh-language-label="Track attendance, lateness, leave, time-off permissions, and attendance corrections on one screen."><span data-mosh-arabic-source>الحضور، التأخير، الإجازات، الأذونات وتصحيحات الدوام في شاشة واحدة.</span></span></p></div><div class="hr-pro-hero-actions"><button class="btn primary" onclick="hrProOpenRequestForm('annual_leave','hr')"><span data-mosh-language-label="Request Leave"><span data-mosh-arabic-source>طلب إجازة</span></span></button><button class="btn" onclick="hrProOpenRequestForm('attendance_correction','hr')"><span data-mosh-language-label="Attendance Correction"><span data-mosh-arabic-source>تصحيح دوام</span></span></button></div></div>
 <div class="hr-pro-kpis">${hrProKpi('طلبات قيد الإجراء',pending.length,'إجازات وتصحيحات')}${hrProKpi('رصيد سنوي متاح',Math.round(annualTotal),'إجمالي الفريق')}${hrProKpi('سجلات حضور',att,'مسجلة في الملفات')}${hrProKpi('سجلات تأخير',delays,'تاريخية')}${hrProKpi('ساعات يوم العمل',state.hrProSettings.workdayHours||8,'إعداد السياسة')}${hrProKpi('إجازة سنوية',state.hrSettings?.annualLeaveDays||14,'يوم سنوياً')}</div>
 <div class="hr-pro-card"><div class="hr-pro-card-head"><b><span data-mosh-language-label="Attendance and Leave Requests"><span data-mosh-arabic-source>طلبات الدوام والإجازات</span></span></b><button class="btn" onclick="openHRPro('requests')"><span data-mosh-language-label="View All"><span data-mosh-arabic-source>عرض الكل</span></span></button></div><div class="hr-pro-card-body flush">${hrProRequestsTable(pending)}</div></div></div>`;}
function hrProRequestsHtml(){const req=(state.hrProRequests||[]).slice().sort((a,b)=>String(b.createdAt||'').localeCompare(String(a.createdAt||'')));return `<div class="hr-pro-shell"><div class="hr-pro-hero"><div><div class="muted">WORKFLOW INBOX</div><h2><span data-mosh-language-label="Requests"><span data-mosh-arabic-source>الطلبات</span></span></h2><p><span data-mosh-language-label="One inbox for employee requests and actions routed through managers, HR, administration, accounting, and logistics."><span data-mosh-arabic-source>صندوق موحد لكل طلبات الموظفين والإجراءات التي تمر بين المدير وHR والإدارة والمحاسبة واللوجستيات.</span></span></p></div><div class="hr-pro-hero-actions"><button class="btn primary" onclick="hrProOpenRequestForm('annual_leave','hr')"><span data-mosh-language-label="New Request"><span data-mosh-arabic-source>طلب جديد</span></span></button></div></div>
 <div class="hr-pro-kpis">${hrProKpi('قيد الإجراء',req.filter(x=>x.status==='pending').length,'تحتاج متابعة')}${hrProKpi('بانتظار المدير',req.filter(x=>x.status==='pending'&&hrProRequestStage(x)==='المدير المباشر').length,'طلبات الفريق')}${hrProKpi('بانتظار HR',req.filter(x=>x.status==='pending'&&hrProRequestStage(x)==='الموارد البشرية').length,'مراجعة الموارد البشرية')}${hrProKpi('بانتظار الإدارة',hrProPendingFor('الإدارة'),'اعتماد إداري')}${hrProKpi('بانتظار المحاسبة',hrProPendingFor('المحاسبة'),'أثر مالي')}${hrProKpi('مكتملة',req.filter(x=>x.status==='approved').length,'طلبات معتمدة')}</div>
 <div class="hr-pro-card"><div class="hr-pro-card-head"><b><span data-mosh-language-label="All Requests"><span data-mosh-arabic-source>كل الطلبات</span></span></b><span class="muted"><span data-mosh-language-label="Newest First"><span data-mosh-arabic-source>الأحدث أولاً</span></span></span></div><div class="hr-pro-card-body flush">${hrProRequestsTable(req)}</div></div></div>`;}
function hrProRequestsTable(req){return `<div class="hr-pro-table-wrap" style="border:0;border-radius:0"><table class="hr-pro-table"><thead><tr><th><span data-mosh-language-label="Request"><span data-mosh-arabic-source>الطلب</span></span></th><th><span data-mosh-language-label="Employee"><span data-mosh-arabic-source>الموظف</span></span></th><th><span data-mosh-language-label="Date"><span data-mosh-arabic-source>التاريخ</span></span></th><th><span data-mosh-language-label="Current Workflow"><span data-mosh-arabic-source>المسار الحالي</span></span></th><th><span data-mosh-language-label="Status"><span data-mosh-arabic-source>الحالة</span></span></th><th></th></tr></thead><tbody>${req.length?req.map(r=>`<tr><td><b>${hrProSystemCaption(hrProTypeLabel(r.type))}</b>${hrProRouteHtml(r)}</td><td>${esc(r.employeeName||'—')}<div class="muted" style="font-size:11px">${hrProSystemCaption(r.department||'')}</div></td><td>${hrProDate(r.createdDate||r.createdAt)}</td><td>${hrProSystemCaption(hrProRequestStage(r))}</td><td><span class="hr-pro-stage ${hrProRequestClass(r)}">${hrProSystemCaption(hrProRequestStatusLabel(r))}</span></td><td><button class="btn" onclick="hrProOpenRequestDetails('${esc(r.id)}')"><span data-mosh-language-label="Open"><span data-mosh-arabic-source>فتح</span></span></button></td></tr>`).join(''):'<tr><td colspan="6"><div class="hr-pro-empty"><span data-mosh-language-label="There are no requests yet. Employees can submit requests from the home page."><span data-mosh-arabic-source>لا يوجد طلبات بعد. يمكن للموظف إرسالها من اللوحة الرئيسية.</span></span></div></td></tr>'}</tbody></table></div>`}
function hrProRecruitmentHtml(){const jobs=(state.hrRecruitmentRequisitions||[]).slice().sort((a,b)=>String(b.createdAt||'').localeCompare(String(a.createdAt||'')));const candidates=jobs.reduce((n,j)=>n+(j.candidates||[]).length,0);return `<div class="hr-pro-shell"><div class="hr-pro-hero"><div><div class="muted">TALENT ACQUISITION</div><h2><span data-mosh-language-label="Recruitment"><span data-mosh-arabic-source>التوظيف</span></span></h2><p><span data-mosh-language-label="From identifying a staffing need to opening a vacancy, interviewing, making an offer, and onboarding."><span data-mosh-arabic-source>من احتياج القسم إلى الشاغر والمقابلات والعرض الوظيفي والمباشرة.</span></span></p></div><div class="hr-pro-hero-actions"><button class="btn primary" onclick="hrProAddRequisition()"><span data-mosh-language-label="Open a Vacancy"><span data-mosh-arabic-source>فتح شاغر</span></span></button></div></div>
 <div class="hr-pro-kpis">${hrProKpi('شواغر مفتوحة',jobs.filter(j=>j.status!=='closed').length,'قيد الاستقطاب')}${hrProKpi('مرشحون',candidates,'ضمن الشواغر')}${hrProKpi('مقابلات',jobs.reduce((n,j)=>n+(j.candidates||[]).filter(c=>c.stage==='interview').length,0),'بانتظار القرار')}${hrProKpi('عروض وظيفية',jobs.reduce((n,j)=>n+(j.candidates||[]).filter(c=>c.stage==='offer').length,0),'مرحلة العرض')}${hrProKpi('تم التعيين',jobs.reduce((n,j)=>n+(j.candidates||[]).filter(c=>c.stage==='hired').length,0),'من هذه الشواغر')}${hrProKpi('احتياج معتمد',jobs.filter(j=>j.approved).length,'موافق عليه')}</div>
 <div class="hr-pro-card"><div class="hr-pro-card-head"><b><span data-mosh-language-label="Job Openings"><span data-mosh-arabic-source>الشواغر</span></span></b><span class="muted"><span data-mosh-language-label="Recruitment Pipeline"><span data-mosh-arabic-source>Pipeline التوظيف</span></span></span></div><div class="hr-pro-card-body">${jobs.length?jobs.map(j=>`<div class="hr-pro-priority"><div class="hr-pro-priority-icon">⌕</div><div><b>${esc(j.title)}</b><small>${esc(j.department||'')} <span data-mosh-language-label="Required"><span data-mosh-arabic-source>· مطلوب</span></span> ${j.headcount||1} · ${(j.candidates||[]).length} <span data-mosh-language-label="Candidate"><span data-mosh-arabic-source>مرشح</span></span></small></div><div style="display:flex;gap:6px"><button class="btn" onclick="hrProAddCandidate('${esc(j.id)}')"><span data-mosh-language-label="Add Candidate"><span data-mosh-arabic-source>إضافة مرشح</span></span></button><button class="btn" onclick="hrProCycleRequisition('${esc(j.id)}')">${(window.MoshLanguage?window.MoshLanguage.uiHtml(((j.status==='closed')?(window.MoshLanguage.uiCaption('إعادة فتح',"Reopen")):(window.MoshLanguage.uiCaption('إغلاق',"Close")))):(j.status==='closed'?'إعادة فتح':'إغلاق'))}</button><button class="btn danger" onclick="hrProDeleteRequisition('${esc(j.id)}')"><span data-mosh-language-label="Delete"><span data-mosh-arabic-source>حذف</span></span></button></div></div>`).join(''):'<div class="hr-pro-empty"><span data-mosh-language-label="There are no vacancies. Start with a recruitment request from a department manager or open a vacancy directly."><span data-mosh-arabic-source>لا توجد شواغر مفتوحة. ابدأ بطلب توظيف من مدير القسم أو افتح شاغراً مباشرة.</span></span></div>'}</div></div></div>`;}
function hrProDate(value){
 if(!value)return '—';
 const date=new Date(String(value).slice(0,10)+'T12:00:00');
 if(Number.isNaN(date.getTime()))return esc(value);
 const format={year:'numeric',month:'short',day:'numeric'};
 return hrProSystemCaption(date.toLocaleDateString('ar-SY',format),date.toLocaleDateString('en',format));
}
function hrProPerformanceHtml(){const active=(state.staffProfiles||[]).filter(isStaffAssignable),reviews=active.reduce((n,p)=>n+(p.evaluationRecords||[]).length,0),recognition=state.hrRecognition||[];const year=new Date().getFullYear(),reviewed=active.filter(p=>(p.evaluationRecords||[]).some(e=>String(e.date||'').startsWith(String(year)))).length;return `<div class="hr-pro-shell"><div class="hr-pro-hero"><div><div class="muted">${hrProSystemCaption('الأداء والتطوير','PERFORMANCE & DEVELOPMENT')}</div><h2><span data-mosh-language-label="Performance and Development"><span data-mosh-arabic-source>الأداء والتطوير</span></span></h2><p><span data-mosh-language-label="Periodic evaluations, development plans, employee recognition, and Employee of the Month."><span data-mosh-arabic-source>تقييمات دورية، خطط تطوير، تقدير الموظفين ونجم الشهر.</span></span></p></div><div class="hr-pro-hero-actions"><button class="btn primary" onclick="hrProAddEvaluation()"><span data-mosh-language-label="Add Evaluation"><span data-mosh-arabic-source>إضافة تقييم</span></span></button><button class="btn" onclick="hrProOpenRequestForm('star_month','hr')"><span data-mosh-language-label="Nominate Employee of the Month"><span data-mosh-arabic-source>ترشيح نجم الشهر</span></span></button></div></div>
 <div class="hr-pro-kpis">${hrProKpi('تم تقييمهم '+year,reviewed,'من '+active.length+' موظف',{
  englishTitle:'Evaluated in '+year,
  englishDescription:'of '+active.length+(active.length===1?' employee':' employees')
 })}${hrProKpi('تقييمات مسجلة',reviews,'تاريخياً')}${hrProKpi('ترشيحات تقدير',recognition.length,'سجل التقدير')}${hrProKpi('تقييمات مطلوبة',Math.max(0,active.length-reviewed),'الدورة الحالية')}${hrProKpi('أوزان الالتزام',state.hrSettings?.performanceWeights?.timeliness||40+'%','ضمن التقييم')}${hrProKpi('أوزان الجودة',state.hrSettings?.performanceWeights?.quality||30+'%','ضمن التقييم')}</div>
 <div class="hr-pro-grid equal"><div class="hr-pro-card"><div class="hr-pro-card-head"><b><span data-mosh-language-label="Recent Evaluations"><span data-mosh-arabic-source>آخر التقييمات</span></span></b></div><div class="hr-pro-card-body">${active.flatMap(p=>(p.evaluationRecords||[]).map(e=>({p,e}))).slice(-8).reverse().map(x=>`<div class="hr-pro-priority"><div class="hr-pro-avatar">${esc(String(x.p.name||'م').charAt(0))}</div><div><b>${esc(x.p.name)}</b><small>${x.e.note||x.e.notes?esc(x.e.note||x.e.notes):hrProSystemCaption('تقييم أداء')} · ${x.e.score||x.e.rating||'—'}</small></div><span class="hr-pro-stage">${hrProDate(x.e.date)}</span></div>`).join('')||'<div class="hr-pro-empty"><span data-mosh-language-label="There are no evaluations yet."><span data-mosh-arabic-source>لا يوجد تقييمات بعد.</span></span></div>'}</div></div>
 <div class="hr-pro-card"><div class="hr-pro-card-head"><b><span data-mosh-language-label="Recognition and Employee of the Month"><span data-mosh-arabic-source>التقدير ونجم الشهر</span></span></b></div><div class="hr-pro-card-body">${recognition.slice(-8).reverse().map(x=>`<div class="hr-pro-priority"><div class="hr-pro-priority-icon">★</div><div><b>${esc(x.employeeName)}</b><small>${x.reason?esc(x.reason):hrProSystemCaption('تقدير')} · ${esc(x.month||'')}</small></div><span class="hr-pro-stage approved">${hrProSystemCaption(x.type==='star_month'?'نجم الشهر':'تقدير')}</span><button class="btn danger" onclick="hrProDeleteRecognition('${esc(x.id)}')"><span data-mosh-language-label="Delete"><span data-mosh-arabic-source>حذف</span></span></button></div>`).join('')||'<div class="hr-pro-empty"><span data-mosh-language-label="Recognition history will appear here."><span data-mosh-arabic-source>سجل التقدير سيظهر هنا.</span></span></div>'}</div></div></div></div>`;}
function hrProDocumentsHtml(){const all=state.staffProfiles||[],today=typeof hrTodayIso==='function'?hrTodayIso():new Date().toISOString().slice(0,10),items=[];all.forEach(p=>{if(p.contractEndDate){const d=typeof hrDaysBetween==='function'?hrDaysBetween(today,p.contractEndDate):999;if(d>=0&&d<=90)items.push({name:p.name,type:'عقد عمل',date:p.contractEndDate,days:d})}(p.documents||[]).forEach(doc=>{if(!doc.expiryDate)return;const d=typeof hrDaysBetween==='function'?hrDaysBetween(today,doc.expiryDate):999;if(d>=0&&d<=90)items.push({name:p.name,type:doc.category||doc.name||'وثيقة',date:doc.expiryDate,days:d})})});items.sort((a,b)=>a.days-b.days);const missingDocs=all.filter(p=>(p.documents||[]).length===0).length,missingContract=all.filter(p=>!p.contractEndDate&&isStaffAssignable(p)).length;return `<div class="hr-pro-shell"><div class="hr-pro-hero"><div><div class="muted">COMPLIANCE & DOCUMENTS</div><h2><span data-mosh-language-label="Contracts and Documents"><span data-mosh-arabic-source>العقود والوثائق</span></span></h2><p><span data-mosh-language-label="Track contracts, IDs, passports, certificates, and alerts before expiration."><span data-mosh-arabic-source>متابعة العقود، الهويات، الجوازات، الشهادات والتنبيهات قبل الانتهاء.</span></span></p></div><div class="hr-pro-hero-actions"><button class="btn primary" onclick="openStaffWorkflowConfig();hrProMarkNav('documents')"><span data-mosh-language-label="Manage Employee Profiles"><span data-mosh-arabic-source>إدارة ملفات الموظفين</span></span></button></div></div>
 <div class="hr-pro-kpis">${hrProKpi('تنتهي خلال 90 يوم',items.length,'عقود ووثائق')}${hrProKpi('ملفات بلا وثائق',missingDocs,'تحتاج استكمال')}${hrProKpi('بدون نهاية عقد',missingContract,'راجع نوع العقد')}${hrProKpi('تنتهي خلال 30 يوم',items.filter(x=>x.days<=30).length,'أولوية عالية')}${hrProKpi('تنتهي خلال 7 أيام',items.filter(x=>x.days<=7).length,'عاجل')}${hrProKpi('إجمالي الوثائق',all.reduce((n,p)=>n+(p.documents||[]).length,0),'مرفوعة على الملفات')}</div>
 <div class="hr-pro-card"><div class="hr-pro-card-head"><b><span data-mosh-language-label="Expiration Calendar"><span data-mosh-arabic-source>روزنامة الانتهاء</span></span></b><span class="muted"><span data-mosh-language-label="Next 90 Days"><span data-mosh-arabic-source>أقرب 90 يوم</span></span></span></div><div class="hr-pro-card-body flush"><div class="hr-pro-table-wrap" style="border:0;border-radius:0"><table class="hr-pro-table"><thead><tr><th><span data-mosh-language-label="Employee"><span data-mosh-arabic-source>الموظف</span></span></th><th><span data-mosh-language-label="Document"><span data-mosh-arabic-source>الوثيقة</span></span></th><th><span data-mosh-language-label="Expiration Date"><span data-mosh-arabic-source>تاريخ الانتهاء</span></span></th><th><span data-mosh-language-label="Remaining"><span data-mosh-arabic-source>المتبقي</span></span></th></tr></thead><tbody>${items.length?items.map(x=>`<tr><td>${esc(x.name)}</td><td>${esc(x.type)}</td><td>${hrProDate(x.date)}</td><td><span class="hr-pro-stage ${x.days<=14?'rejected':x.days<=30?'pending':''}">${window.MoshLanguage?.markup((x.days)+' يوم',(x.days)+(Number(x.days)===1?' day':' days'))??((x.days)+' يوم')}</span></td></tr>`).join(''):'<tr><td colspan="4"><div class="hr-pro-empty"><span data-mosh-language-label="There are no contracts or documents expiring soon."><span data-mosh-arabic-source>لا يوجد عقود أو وثائق قريبة الانتهاء.</span></span></div></td></tr>'}</tbody></table></div></div></div></div>`;}
function hrProActionsHtml(){const actions=[['promotion','ترقية','تغيير مسمى أو مستوى وظيفي'],['transfer','نقل موظف','بين الأقسام أو الفروع'],['secondment','انتداب','مهمة عمل أو موقع مؤقت'],['reward','مكافأة','مالية أو تقديرية'],['deduction','خصم','خصم موثق مع السبب'],['warning','إنذار / لفت نظر','إجراء وظيفي رسمي'],['appreciation','تقدير','إشادة وتقدير رسمي'],['star_month','نجم الشهر','ترشيح واعتماد'],['termination','إنهاء خدمة','بدء مسار التصفية']];const recent=(state.hrProRequests||[]).filter(r=>['action','finance','recognition','offboarding'].includes(HR_PRO_REQUESTS[r.type]?.category)).slice(-12).reverse();return `<div class="hr-pro-shell"><div class="hr-pro-hero"><div><div class="muted">EMPLOYEE ACTIONS</div><h2><span data-mosh-language-label="Employment Actions"><span data-mosh-arabic-source>الإجراءات الوظيفية</span></span></h2><p><span data-mosh-language-label="Each employment change begins with a documented request and routes automatically to the responsible party."><span data-mosh-arabic-source>كل تغيير وظيفي يبدأ بطلب موثق وينتقل تلقائياً للجهة التي لها أثر عليه.</span></span></p></div></div><div class="hr-pro-actions-grid">${actions.map(a=>hrProAction(a[1],a[2],`hrProOpenRequestForm('${a[0]}','hr')`)).join('')}</div><div class="hr-pro-card"><div class="hr-pro-card-head"><b><span data-mosh-language-label="Recent Actions"><span data-mosh-arabic-source>آخر الإجراءات</span></span></b></div><div class="hr-pro-card-body flush">${hrProRequestsTable(recent)}</div></div></div>`;}
function hrProOffboardingHtml(){const cases=state.hrOffboardingCases||[];return `<div class="hr-pro-shell"><div class="hr-pro-hero"><div><div class="muted">OFFBOARDING & CLEARANCE</div><h2><span data-mosh-language-label="Separation and Settlement"><span data-mosh-arabic-source>إنهاء الخدمة والتصفية</span></span></h2><p><span data-mosh-language-label="Orderly closure of the file: HR, extradition, financial settlement and closure of the account."><span data-mosh-arabic-source>إغلاق منظم للملف: HR، تسليم العهد، التسوية المالية، وإغلاق الحساب.</span></span></p></div><div class="hr-pro-hero-actions"><button class="btn primary" onclick="hrProOpenRequestForm('termination','hr')"><span data-mosh-language-label="Start Separation"><span data-mosh-arabic-source>بدء إنهاء خدمة</span></span></button></div></div>
 <div class="hr-pro-kpis">${hrProKpi('حالات مفتوحة',cases.filter(c=>c.status!=='closed').length,'تحت التصفية')}${hrProKpi('بانتظار HR',cases.filter(c=>!c.hr).length,'إجراءات الموارد البشرية')}${hrProKpi('بانتظار اللوجستيات',cases.filter(c=>!c.logistics).length,'عهد وأصول')}${hrProKpi('بانتظار المحاسبة',cases.filter(c=>!c.accounting).length,'مستحقات وتسوية')}${hrProKpi('بانتظار إغلاق الحساب',cases.filter(c=>!c.system).length,'وصول النظام')}${hrProKpi('مغلقة',cases.filter(c=>c.status==='closed').length,'تصفية مكتملة')}</div>
 <div class="hr-pro-card"><div class="hr-pro-card-head"><b><span data-mosh-language-label="Settlement Queue"><span data-mosh-arabic-source>قائمة التصفية</span></span></b><span class="muted"><span data-mosh-language-label="Select each step as you complete it."><span data-mosh-arabic-source>اضغط على كل خطوة عند إنجازها</span></span></span></div><div class="hr-pro-card-body">${cases.length?cases.map(c=>`<div class="hr-pro-priority"><div class="hr-pro-avatar">${esc(String(c.employeeName||'م').charAt(0))}</div><div><b>${esc(c.employeeName)}</b><small>${esc(c.reason||'إنهاء خدمة')} <span data-mosh-language-label=":: Last day"><span data-mosh-arabic-source>· آخر يوم</span></span> ${hrProDate(c.lastWorkDay)}</small><div class="hr-pro-clearance"><button class="${c.hr?'done':''}" onclick="hrProToggleClearance('${esc(c.id)}','hr')">HR</button><button class="${c.logistics?'done':''}" onclick="hrProToggleClearance('${esc(c.id)}','logistics')"><span data-mosh-language-label="Logistics"><span data-mosh-arabic-source>اللوجستيات</span></span></button><button class="${c.accounting?'done':''}" onclick="hrProToggleClearance('${esc(c.id)}','accounting')"><span data-mosh-language-label="Accounting"><span data-mosh-arabic-source>المحاسبة</span></span></button><button class="${c.system?'done':''}" onclick="hrProToggleClearance('${esc(c.id)}','system')"><span data-mosh-language-label="Account"><span data-mosh-arabic-source>الحساب</span></span></button></div></div><span class="hr-pro-stage ${c.status==='closed'?'approved':'pending'}">${(window.MoshLanguage?window.MoshLanguage.uiHtml(((c.status==='closed')?(window.MoshLanguage.uiCaption('مغلقة',"Closed")):(window.MoshLanguage.uiCaption('قيد التصفية',"Settlement In Progress")))):(c.status==='closed'?'مغلقة':'قيد التصفية'))}</span></div>`).join(''):'<div class="hr-pro-empty"><span data-mosh-language-label="There are no separation cases."><span data-mosh-arabic-source>لا توجد حالات إنهاء خدمة حالياً.</span></span></div>'}</div></div></div>`;}

async function hrProOpenOfficialHolidays(){
 const api=window.MoshApi,caption=hrProSystemCaption;
 if(!api?.user?.manageLeavePolicy)return;
 const owner=api.user.id;
 const today=hrLeaveToday(api.serverNow?.());
 hrProShowModal(
  '<div class="hr-pro-modal-head"><h3>'+caption('العطل الرسمية')+'</h3><button type="button" class="hr-pro-modal-close" onclick="hrProCloseModal()" aria-label="إغلاق" data-mosh-language-attributes="{&quot;aria-label&quot;:[&quot;إغلاق&quot;,&quot;Close&quot;]}">×</button></div>'+
  '<form id="hrOfficialHolidayForm"><div class="hr-pro-modal-body"><div class="hr-pro-form-grid">'+
  '<div class="hr-pro-form-field full"><label for="hrHolidayName">'+caption('اسم العطلة الرسمية')+'</label><input id="hrHolidayName" name="name" maxlength="150" required></div>'+
  '<div class="hr-pro-form-field"><label for="hrHolidayFrom">'+caption('من تاريخ')+'</label><input type="date" id="hrHolidayFrom" name="startDate" min="'+today+'" required></div>'+
  '<div class="hr-pro-form-field"><label for="hrHolidayTo">'+caption('إلى تاريخ')+'</label><input type="date" id="hrHolidayTo" name="endDate" min="'+today+'" required></div></div>'+
  '<p id="hrHolidayMessage" role="status" hidden></p><ul id="hrHolidayList"></ul></div>'+
  '<div class="hr-pro-modal-foot"><button type="button" class="btn" onclick="hrProCloseModal()">'+caption('إغلاق')+'</button>'+
  '<button class="btn primary" type="submit">'+caption('إضافة عطلة رسمية')+'</button></div></form>'
 );
 const form=document.getElementById('hrOfficialHolidayForm');
 const message=form.querySelector('#hrHolidayMessage'),list=form.querySelector('#hrHolidayList');
 const button=form.querySelector('button[type=submit]');
 const path='/r19/hr/official-holidays';
 const visible=()=>form.isConnected&&api.user?.id===owner;
 let holidays=[],attempt;
 function say(text){
  message.hidden=!text;
  if(window.MoshLanguage)window.MoshLanguage.setText(message,text);
  else message.textContent=text;
 }
 function render(){
  list.replaceChildren(...holidays.slice().sort((a,b)=>a.startDate.localeCompare(b.startDate)).map(holiday=>{
   const item=document.createElement('li');
   item.textContent=holiday.name+' · '+holiday.startDate+(holiday.startDate===holiday.endDate?'':' – '+holiday.endDate);
   return item;
  }));
 }
 form.onsubmit=async event=>{
  event.preventDefault();
  if(!visible()||button.disabled)return;
  const data=Object.fromEntries(new FormData(form));
  if(!data.name.trim()){form.elements.name.focus();return;}
  if(data.endDate<data.startDate){say('تاريخ النهاية لازم يكون بنفس يوم البداية أو بعده.');return;}
  const signature=JSON.stringify(data);
  if(attempt?.signature!==signature)attempt={signature,requestId:crypto.randomUUID()};
  button.disabled=true;
  say('');
  try{
   const saved=await api.request(path,{method:'POST',body:{...data,requestId:attempt.requestId}});
   if(!visible())return;
   holidays=holidays.filter(holiday=>holiday.startDate!==saved.startDate).concat(saved);
   render();
   form.reset();
   attempt=null;
   say('تم حفظ العطلة الرسمية.');
  }catch(error){if(visible())say(error.message);}
  finally{button.disabled=false;}
 };
 button.disabled=true;
 try{
  const result=await api.request(path);
  if(visible()){holidays=result.holidays;render();}
 }catch(error){if(visible())say(error.message);}
 finally{button.disabled=false;}
}
function hrProReportsHtml(){const active=(state.staffProfiles||[]).filter(isStaffAssignable),req=state.hrProRequests||[];return `<div class="hr-pro-shell"><div class="hr-pro-hero"><div><div class="muted">PEOPLE ANALYTICS & SETTINGS</div><h2><span data-mosh-language-label="Reports and Settings"><span data-mosh-arabic-source>التقارير والإعدادات</span></span></h2><p><span data-mosh-language-label="Core policies and operational metrics for HR and management."><span data-mosh-arabic-source>سياسات أساسية ومؤشرات تشغيلية تساعد HR والإدارة على اتخاذ القرار.</span></span></p></div>${window.MoshApi?.user?.manageLeavePolicy?'<button type="button" class="btn" onclick="hrProOpenOfficialHolidays()">'+hrProSystemCaption('العطل الرسمية')+'</button>':''}</div>
 <div class="hr-pro-kpis">${hrProKpi('القوة العاملة',active.length,'موظف نشط')}${hrProKpi('معدل إكمال الطلبات',req.length?Math.round(req.filter(r=>r.status==='approved').length/req.length*100)+'%':'—','طلبات معتمدة')}${hrProKpi('إجازات سنوية',state.hrSettings?.annualLeaveDays||14,'يوم / سنة')}${hrProKpi('إجازات مرضية',state.hrSettings?.sickLeaveDays||14,'يوم / سنة')}${hrProKpi('ساعات العمل',state.hrProSettings.workdayHours||8,'ساعة / يوم')}${hrProKpi('إنذارات فعالة',active.reduce((n,p)=>n+(typeof hrActiveWarnings==='function'?hrActiveWarnings(p).length:0),0),'على ملفات الموظفين')}</div>
 <div class="hr-pro-grid equal"><div class="hr-pro-card"><div class="hr-pro-card-head"><b><span data-mosh-language-label="Policy Settings"><span data-mosh-arabic-source>إعدادات السياسات</span></span></b></div><div class="hr-pro-card-body"><div class="hr-pro-settings"><div class="hr-pro-setting"><label><span data-mosh-language-label="Annual Leave / Days"><span data-mosh-arabic-source>الإجازة السنوية / يوم</span></span></label><input id="hrSetAnnual" type="number" value="${state.hrSettings?.annualLeaveDays||14}"></div><div class="hr-pro-setting"><label><span data-mosh-language-label="Sick Leave / Days"><span data-mosh-arabic-source>الإجازة المرضية / يوم</span></span></label><input id="hrSetSick" type="number" value="${state.hrSettings?.sickLeaveDays||14}"></div><div class="hr-pro-setting"><label><span data-mosh-language-label="Hours per Workday"><span data-mosh-arabic-source>ساعات يوم العمل</span></span></label><input id="hrSetHours" type="number" value="${state.hrProSettings.workdayHours||8}"></div><div class="hr-pro-setting"><label><span data-mosh-language-label="Warning Validity / Days"><span data-mosh-arabic-source>مدة صلاحية الإنذار / يوم</span></span></label><input id="hrSetWarning" type="number" value="${state.hrSettings?.warningValidityDays||365}"></div></div><div style="margin-top:10px"><button class="btn primary" onclick="hrProSavePolicies()"><span data-mosh-language-label="Save Policies"><span data-mosh-arabic-source>حفظ السياسات</span></span></button></div></div></div>
 <div class="hr-pro-card"><div class="hr-pro-card-head"><b><span data-mosh-language-label="Suggested Reports"><span data-mosh-arabic-source>تقارير مقترحة</span></span></b></div><div class="hr-pro-card-body"><div class="hr-pro-priority"><div class="hr-pro-priority-icon">▤</div><div><b><span data-mosh-language-label="Workforce Report"><span data-mosh-arabic-source>تقرير القوة العاملة</span></span></b><small><span data-mosh-language-label="By department, status, work type, and hire date."><span data-mosh-arabic-source>حسب القسم، الحالة، نوع العمل وتاريخ التعيين.</span></span></small></div></div><div class="hr-pro-priority"><div class="hr-pro-priority-icon">◷</div><div><b><span data-mosh-language-label="Attendance and Leave Report"><span data-mosh-arabic-source>تقرير الحضور والإجازات</span></span></b><small><span data-mosh-language-label="Absences, lateness, leave balances, and usage."><span data-mosh-arabic-source>غياب، تأخير، أرصدة واستخدام الإجازات.</span></span></small></div></div><div class="hr-pro-priority"><div class="hr-pro-priority-icon">◎</div><div><b><span data-mosh-language-label="Performance Report"><span data-mosh-arabic-source>تقرير الأداء</span></span></b><small><span data-mosh-language-label="Evaluations, development, promotions, and recognition."><span data-mosh-arabic-source>التقييمات، التطوير، الترقيات والتقدير.</span></span></small></div></div><div class="hr-pro-priority"><div class="hr-pro-priority-icon">⌁</div><div><b><span data-mosh-language-label="Employee Turnover Report"><span data-mosh-arabic-source>تقرير دوران الموظفين</span></span></b><small><span data-mosh-language-label="Hiring, resignations, and separations."><span data-mosh-arabic-source>تعيينات، استقالات وإنهاء خدمات.</span></span></small></div></div></div></div></div></div>`;}
function hrLeaveToday(at){
 return window.MoshUI19?.dateKey(at)||hrTodayIso();
}
function hrLeaveDateViolation(date,fromTime=''){
 const moment=window.MoshApi?.serverNow?.()??Date.now(),today=hrLeaveToday(moment);
 if(date&&date<today)return 'اختر تاريخ إجازة من اليوم فما بعد.';
 if(date===today&&fromTime){
  const zone=window.MOSH_COMPANY_TIME_ZONE||'Asia/Damascus';
  const clock=new Intl.DateTimeFormat('en-GB',{timeZone:zone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(moment));
  if(fromTime<clock)return 'اختر وقت بداية للإذن الساعي من الوقت الحالي فما بعد.';
 }
 return '';
}

function hrProEmployeeOptions(selected='',excluded=''){
 const people=(state.staffProfiles||[]).filter(p=>!p.archivedAt&&isStaffAssignable(p)&&String(p.id)!==String(excluded));
 return people.slice().sort((a,b)=>String(a.name).localeCompare(String(b.name),'ar')).map(p=>
  '<option value="'+esc(p.id)+'"'+(String(p.id)===String(selected)?' selected':'')+'>'+esc(p.name)+' · '+esc(p.department||'')+'</option>').join('');
}
function hrProNewServiceForm(id,title,fields,submit){
 const caption=hrProSystemCaption;
 hrProShowModal('<div class="hr-pro-modal-head"><h3>'+caption(title)+'</h3>'+
  '<button type="button" class="hr-pro-modal-close" onclick="hrProCloseModal()" aria-label="إغلاق" data-mosh-language-attributes="{&quot;aria-label&quot;:[&quot;إغلاق&quot;,&quot;Close&quot;]}">×</button></div>'+
  '<form id="'+id+'"><div class="hr-pro-modal-body"><div class="hr-pro-form-grid">'+fields+'</div><p data-hr-service-status role="status" hidden></p></div>'+
  '<div class="hr-pro-modal-foot"><button type="button" class="btn" data-hr-step-back onclick="hrProCloseModal()">'+caption('رجوع')+'</button>'+
  '<button class="btn primary" type="submit" disabled>'+caption(submit)+'</button></div></form>');
 return document.getElementById(id);
}
function hrProServiceField(id,name,label,control,wide=false){
 return '<div class="hr-pro-form-field'+(wide?' full':'')+'"><label for="'+id+'">'+hrProSystemCaption(label)+'</label>'+
  control.replace('__FIELD__','id="'+id+'" name="'+name+'"')+'</div>';
}
const hrProPendingRequests=new Set();
function hrProRequestKey(type,mode){
 return JSON.stringify([window.MoshApi?.user?.id,type,mode]);
}
function hrProLockRequest(type,mode,button){
 const key=hrProRequestKey(type,mode);
 const modal=button?.closest('#hrProModalRoot');
 if(!modal||button.disabled||hrProPendingRequests.has(key))return null;
 const controls=[...modal.querySelectorAll('.hr-pro-modal-head button,.hr-pro-modal-foot button')].filter(control=>!control.disabled);
 hrProPendingRequests.add(key);
 modal.dataset.hrRequestPending='';
 button.setAttribute('aria-busy','true');
 for(const control of controls)control.disabled=true;
 return ()=>{
  hrProPendingRequests.delete(key);
  delete modal.dataset.hrRequestPending;
  button.removeAttribute('aria-busy');
  for(const control of controls)control.disabled=false;
 };
}
async function hrProOpenMonthlyAdvance(){
 const api=window.MoshApi,who=api?.user?.id,employeeId=api?.user?.employeeId;
 if(!who)return;
 const caption=hrProSystemCaption;
 const form=hrProNewServiceForm('hrMonthlyAdvanceForm','طلب سلفة',
  '<div id="hrMonthlyAdvanceSummary" class="hr-pro-form-field full"></div>'+
  hrProServiceField('hrAdvanceAmount','amount','المبلغ المطلوب','<input __FIELD__ type="number" step="0.01" min="0.01" required disabled>')+
  hrProServiceField('hrAdvanceReason','reason','السبب / التفاصيل','<textarea __FIELD__ rows="3" maxlength="2000" required disabled></textarea>',true),'إرسال الطلب');
 const button=form.querySelector('button[type=submit]'),message=form.querySelector('[data-hr-service-status]');
 const amount=form.elements.amount,reason=form.elements.reason;
 const current=()=>form.isConnected&&api.user?.id===who;
 const say=text=>hrProMedicalProgress(message,text);
 let limit,attempt;
 try{
  limit=await api.request('/r19/hr/advance-limit');
  if(!current())return;
  const summary=form.querySelector('#hrMonthlyAdvanceSummary');
  summary.innerHTML='<div>'+caption('أيام الحضور المسجّلة')+' <bdi>'+esc(limit.workedDays)+'</bdi> / <bdi>'+esc(limit.monthDays)+'</bdi></div>'+
   '<div>'+caption('الحد الأعلى للسلفة')+' <bdi>'+esc(limit.maxAmount)+' '+esc(limit.currency)+'</bdi></div>';
  if(limit.alreadyRequested){say('قدّمت طلب سلفة لهذا الشهر. يسمح بطلب واحد بالشهر.');return;}
  if(!limit.hasSalary){say('اطلب من الموارد البشرية تسجيل راتبك الشهري.');return;}
  if(Number(limit.maxAmount)<=0){say('ما في أيام حضور مكتملة تسمح بسلفة هالشهر.');return;}
  amount.max=limit.maxAmount;
  amount.disabled=reason.disabled=button.disabled=false;
 }catch(error){if(current())say(error.message);return;}
 form.onsubmit=async event=>{
  event.preventDefault();
  if(!current()||button.disabled||!reason.value.trim())return;
  const payload={type:'advance',employeeId:String(employeeId),reason:reason.value.trim(),data:{amount:amount.value,currency:limit.currency}};
  const signature=JSON.stringify(payload);
  if(attempt?.signature!==signature)attempt={signature,id:'HRR/'+crypto.randomUUID()};
  const release=hrProLockRequest('advance','self',button);
  if(!release)return;
  say('');
  try{
   const saved=await api.request('/hr-requests',{method:'POST',headers:{'Idempotency-Key':attempt.id},body:{...payload,id:attempt.id}});
   if(api.user?.id!==who)return;
   if(saved?.id!==attempt.id||!Number.isInteger(saved._version))throw new Error('تعذّر تأكيد إرسال طلب السلفة.');
   api.acceptServerChanges([{resource:'hr-requests',id:saved.id,data:saved}],who);
   if(form.isConnected){
    hrProCloseModal();
    renderEmployeePortal();
    window.MoshEmployeePortal20?.openSection('requests');
   }
  }catch(error){if(current())say(error.message||'تعذّر تأكيد إرسال طلب السلفة.');}
  finally{release();}
 };
}
function hrProOpenAttendanceCorrection(){
 const api=window.MoshApi,who=api?.user?.id;
 if(!api?.user?.canCorrectAttendance)return;
 const today=hrLeaveToday(api.serverNow?.());
 const caption=hrProSystemCaption;
 const form=hrProNewServiceForm('hrAttendanceCorrectionForm','تصحيح دوام',
  hrProServiceField('hrCorrectionEmployee','employeeId','الموظف','<select __FIELD__ required><option value="">'+esc('اختر الموظف')+'</option>'+hrProEmployeeOptions()+'</select>',true)+
  hrProServiceField('hrCorrectionDate','workDate','من تاريخ','<input __FIELD__ type="date" max="'+today+'" value="'+today+'" required>')+
  hrProServiceField('hrCorrectionRecord','attendanceId','سجل الدوام','<select __FIELD__ disabled></select>')+
  hrProServiceField('hrCorrectionIn','inTime','وقت الدخول الصحيح','<input __FIELD__ type="time" required>')+
  hrProServiceField('hrCorrectionOutDate','outDate','تاريخ الخروج','<input __FIELD__ type="date" max="'+today+'" value="'+today+'" required>')+
  hrProServiceField('hrCorrectionOut','outTime','وقت الخروج الصحيح','<input __FIELD__ type="time" required>')+
  hrProServiceField('hrCorrectionReason','reason','سبب التصحيح','<textarea __FIELD__ rows="3" minlength="3" maxlength="2000" required></textarea>',true),'حفظ التصحيح');
 const fields=form.elements,button=form.querySelector('button[type=submit]');
 const status=form.querySelector('[data-hr-service-status]');
 const say=text=>hrProMedicalProgress(status,text);
 const current=()=>form.isConnected&&api.user?.id===who;
 const allowedRecord=r=>!['cancelled','rejected','overridden'].includes(r.status);
 let snapshot,ticket=0,attempt,matches=[],saving=false;
 function fillTimes(){
  const record=matches.find(r=>String(r.id)===fields.attendanceId.value);
  fields.inTime.value=record?.inTime||record?.checkIn||record?.firstIn||'';
  fields.outTime.value=record?.outTime||record?.checkOut||record?.lastOut||'';
  fields.outDate.value=record?.outDate||fields.workDate.value;
  fields.outDate.dispatchEvent(new Event('input',{bubbles:true}));
  button.disabled=saving||!snapshot||!fields.workDate.value||matches.length>0&&!record;
 }
 function loadDay(){
  matches=(snapshot?.attendance||[]).filter(r=>r.id&&allowedRecord(r)&&(r.date||r.workDate)===fields.workDate.value);
  fields.attendanceId.replaceChildren();
  if(!matches.length||matches.length>1){
   const option=new Option(matches.length?'اختر سجل الدوام':'تسجيل دوام مفقود','');
   if(window.MoshLanguage)window.MoshLanguage.setText(option,option.textContent);
   fields.attendanceId.append(option);
  }
  for(const record of matches){
   fields.attendanceId.add(new Option((record.inTime||record.checkIn||'—')+' – '+(record.outTime||record.checkOut||'—'),record.id));
  }
  fields.attendanceId.disabled=!snapshot||!matches.length;
  fillTimes();
 }
 fields.employeeId.onchange=async()=>{
  const selected=fields.employeeId.value,sequence=++ticket;
  snapshot=null;
  loadDay();
  say('');
  if(!selected)return;
  try{
   const profile=await api.request('/r29/hr/employees/'+encodeURIComponent(selected));
   if(api.user?.id!==who||ticket!==sequence)return;
   snapshot=profile;
   loadDay();
  }catch(error){if(api.user?.id===who&&ticket===sequence)say(error.message);}
 };
 fields.workDate.onchange=loadDay;
 fields.attendanceId.onchange=fillTimes;
 form.onsubmit=async event=>{
  event.preventDefault();
  if(!snapshot||saving||button.disabled||!current())return;
  const employeeId=fields.employeeId.value,reason=fields.reason.value.trim();
  if(reason.length<3){say('اكتب سبب التصحيح.');return;}
  const body={action:'attendance-correction',attendanceId:fields.attendanceId.value||null,
   startAt:fields.workDate.value+'T'+fields.inTime.value,endAt:fields.outDate.value+'T'+fields.outTime.value,
   reason,_version:snapshot.employee._version,workflowVersion:snapshot.workflowVersion};
  const signature=JSON.stringify([employeeId,body]);
  if(attempt?.signature!==signature)attempt={signature,id:crypto.randomUUID()};
  submitCorrection(body,employeeId);
 };
 async function submitCorrection(body,employeeId){
  saving=true;
  form.setAttribute('aria-busy','true');
  button.disabled=true;
  say('');
  try{
   const saved=await api.request('/r29/hr/employees/'+encodeURIComponent(employeeId),{method:'POST',body:{...body,requestId:attempt.id}});
   if(api.user?.id!==who)return;
   if(String(saved?.employee?.id)!==employeeId)throw new Error('تعذّر تأكيد حفظ التصحيح.');
   api.acceptServerChanges([{resource:'employees',id:employeeId,data:saved.employee}],who);
   if(form.isConnected){
    hrProCloseModal();
    if(document.getElementById('hrApp')?.classList.contains('active'))openHRPro('attendance');
   }
   window.MoshUI19?.toast('تم حفظ تصحيح الدوام.');
  }catch(error){if(current())say(error.message||'تعذّر تأكيد حفظ التصحيح.');}
  finally{form.removeAttribute('aria-busy');saving=false;button.disabled=!snapshot||!fields.workDate.value||matches.length>0&&!fields.attendanceId.value;}
 }
}

const HR_LEAVE_REQUEST_TYPES=['annual_leave','sick_leave','hourly_leave'];
function hrProOpenLeavePicker(draft={}){
 const caption=hrProSystemCaption;
 const option=(value,label)=>{
  const english=window.MoshLanguage?.translation(label);
  return '<option value="'+value+'"'+(english?' data-mosh-language-attributes="'+esc(JSON.stringify({label:[null,english]}))+'"':'')+'>'+esc(label)+'</option>';
 };
 hrProShowModal('<div class="hr-pro-modal-head"><h3 id="hrLeavePickerTitle">'+caption('طلب إجازة')+'</h3><button type="button" class="hr-pro-modal-close" onclick="hrProCloseModal()" aria-label="إغلاق" data-mosh-language-attributes="{&quot;aria-label&quot;:[&quot;إغلاق&quot;,&quot;Close&quot;]}">×</button></div>'
  +'<div class="hr-pro-modal-body"><div class="hr-pro-form-grid">'
  +'<div class="hr-pro-form-field full"><label for="hrLeaveType">'+caption('نوع الإجازة')+'</label><select id="hrLeaveType">'
  +option('','اختر نوع الإجازة')+option('annual_leave','إجازة سنوية')+option('sick_leave','إجازة مرضية')+'</select></div></div></div>'
  +'<div class="hr-pro-modal-foot"><button type="button" class="btn" onclick="hrProCloseModal()">'+caption('إلغاء')+'</button><button type="button" class="btn primary" id="hrLeaveContinue" disabled>'+caption('متابعة')+'</button></div>');
 const root=document.getElementById('hrProModalRoot');
 const modal=root.querySelector('.hr-pro-modal');
 modal.setAttribute('role','dialog');modal.setAttribute('aria-modal','true');modal.setAttribute('aria-labelledby','hrLeavePickerTitle');
 const type=root.querySelector('#hrLeaveType');
 const next=root.querySelector('#hrLeaveContinue');
 type.value=draft.type||'';
 type.onchange=()=>{next.disabled=!type.value;};
 type.onchange();
 next.onclick=()=>window.hrProOpenRequestForm(type.value,'self',draft[type.value]||{});
 type.focus();
}

function hrProPhotoRequestButton(request){
 const key=request.type==='profile_photo_change'?request.data?.profilePhotoKey:null;
 return key?'<button type="button" class="btn" data-hr-profile-photo="'+esc(key)+'">'+hrProSystemCaption('عرض الصورة المقترحة','View proposed photo')+'</button>':'';
}
function hrProCanDecideRequest(request){
 if(request.status!=='pending'||request.pendingApprovalStage)return false;
 if(request.type!=='profile_photo_change')return true;
 const user=window.MoshApi?.user,auth=window.MoshAuth37;
 if(!user?.id||user.active===false||user.mustChange||String(user.employeeId||'')===String(request.employeeId||''))return false;
 return user.isRoot===true||(auth?.departmentApp(user.department)==='hr'&&auth.canModule('hr','approve'));
}
document.addEventListener('click',async event=>{
 const button=event.target.closest?.('[data-hr-profile-photo]');
 if(!button||button.disabled)return;
 const api=window.MoshApi,owner=api?.user?.id,dialog=button.closest('dialog');
 if(!owner)return;
 button.disabled=true;
 try{
  const image=await api.request('/files/'+encodeURIComponent(button.dataset.hrProfilePhoto)+'/content',{binary:true});
  if(api.user?.id!==owner||!button.isConnected||(dialog&&!dialog.open))return;
  const language=window.MoshLanguage;
  if(!image?.size||!['image/jpeg','image/png','image/webp'].includes(image.type)){
   const message=language?.uiPlain(language.uiCaption('تعذّر فتح الصورة المقترحة.','Could not display the proposed photo.'))??'تعذّر فتح الصورة المقترحة.';
   throw new Error(message);
  }
  const label=language?.uiPlain(language.uiCaption('الصورة المقترحة','Proposed photo'))??'الصورة المقترحة';
  window.openTaskChatImage(image,label,button);
 }catch(error){
  if(api.user?.id===owner)window.MoshUI19?.toast(error.message||'تعذّر فتح الصورة المقترحة.',true);
 }finally{button.disabled=false;}
});
function hrProMedicalReportButton(request){
 const key=request.type==='sick_leave'?request.data?.medicalReportKey:null;
 return key?'<button type="button" class="btn" data-mp-open="'+esc(key)+'">معاينة</button><button type="button" class="btn" data-hr-medical-download="'+esc(key)+'">'+hrProSystemCaption('تنزيل التقرير الطبي')+'</button>':'';
}
document.addEventListener('click',async event=>{
 const button=event.target.closest?.('[data-hr-medical-download]');
 if(!button||button.disabled)return;
 const api=window.MoshApi,owner=api.user?.id;
 if(!owner)return;
 button.disabled=true;
 try{
  const file=await api.file(button.dataset.hrMedicalDownload);
  if(api.user?.id!==owner||!button.isConnected)return;
  const url=URL.createObjectURL(file.blob),link=document.createElement('a');
  link.href=url;link.download=file.name||'medical-report';link.click();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
 }catch(error){
  if(api.user?.id===owner)window.MoshUI19?.toast(error.message||'تعذّر تنزيل التقرير الطبي.',true);
 }finally{button.disabled=false;}
});

function hrProMedicalProgress(node,message){
 if(!node)return;
 node.hidden=!message;
 if(window.MoshLanguage)window.MoshLanguage.setText(node,message);
 else node.textContent=message;
}
async function hrProSendLeaveRequest(type,mode,data){
 const api=window.MoshApi;
 const ownerId=String(api.user?.id||'');
 if(!ownerId)throw new Error('سجّل الدخول أولاً.');
 const employeeId=mode==='self'?api.user.employeeId:document.getElementById('hrReqEmployeeId')?.value;
 if(!employeeId)throw new Error('اختر موظفاً مرتبطاً بحساب قبل إرسال الإجازة.');
 const reason=(document.getElementById('hrReqReason')?.value||'').trim();
 if(!reason)throw new Error('اكتب سبب الإجازة قبل الإرسال.');
 const hourly=type==='hourly_leave';
 const dates=hourly?{date:data.date,fromTime:data.fromTime,toTime:data.toTime}:{startDate:data.startDate,endDate:data.endDate};
 const violation=hrLeaveDateViolation(hourly?dates.date:dates.startDate,hourly?dates.fromTime:'');
 if(violation)throw new Error(violation);

 const button=document.querySelector('#hrProModalRoot .hr-pro-modal-foot .primary');
 if(!button||button.disabled)return false;
 const reportInput=type==='sick_leave'?document.getElementById('hrReqMedicalReport'):null;
 const file=reportInput?.files[0];
 if(type==='sick_leave'&&!file)throw new Error('يرجى إرفاق تقرير طبي قبل إرسال الإجازة المرضية.');
 const release=hrProLockRequest(type,mode,button);
 if(!release)return false;
 const progress=reportInput?button.parentElement.querySelector('#hrReqMedicalStatus'):null;
 if(reportInput)reportInput.disabled=true;
 try{
  if(file){
   if(button.leaveReport?.blob!==file)button.leaveReport={blob:file,name:file.name,key:'HRMED-'+crypto.randomUUID(),kind:'hr-medical-report'};
   const report=button.leaveReport;
   if(!report.uploaded){
    hrProMedicalProgress(progress,'جارٍ رفع التقرير الطبي…');
    if(await api.upload(report)!==report.key)throw new Error('ارفع التقرير الطبي أولاً.');
    report.uploaded=true;
   }
   if(!button.isConnected||String(api.user?.id||'')!==ownerId)return false;
   dates.medicalReportKey=report.key;
  }
  const payload={type,employeeId:String(employeeId),reason,data:dates};
  const signature=JSON.stringify(payload);
  if(button.leaveSubmission?.signature!==signature)button.leaveSubmission={signature,id:'HRR/'+crypto.randomUUID()};
  const {id}=button.leaveSubmission;
  const options={method:'POST',headers:{'Idempotency-Key':id},body:{id,...payload}};
  hrProMedicalProgress(progress,'جارٍ إرسال طلب الإجازة…');
  const saved=await api.request('/hr-requests',options);
  if(String(api.user?.id||'')!==ownerId)return false;
  if(saved?.id!==id||!Number.isInteger(Number(saved._version)))throw new Error('تعذّر تأكيد إرسال طلب الإجازة. أعد المحاولة من النموذج.');
  api.acceptServerChanges([{resource:'hr-requests',id,data:saved}],ownerId);
  if(!button.isConnected)return true;
  hrProCloseModal();
  hrProUpdateEmployeeServiceStatus();
  if(document.getElementById('employeePortalApp')?.classList.contains('active'))renderEmployeePortal();
  if(document.getElementById('hrApp')?.classList.contains('active'))openHRPro('requests');
  return true;
 }finally{
   hrProMedicalProgress(progress,'');
   if(reportInput)reportInput.disabled=false;
   release();
 }
}

function hrProShowLeaveDays(){
 const root=document.getElementById('hrProModalRoot');
 const start=root.querySelector('#hrReqStart'),end=root.querySelector('#hrReqEnd');
 const summary=root.querySelector('#hrReqLeaveDays');
 const list=root.querySelector('#hrReqLeaveDayList'),more=root.querySelector('#hrReqLeaveDaysMore');
 const chooseDates='اختاري تاريخ البداية والنهاية لعرض أيام الإجازة.';
 const dayMs=86400000;
 const dateFormat={timeZone:'UTC',weekday:'long',year:'numeric',month:'short',day:'numeric'};
 const arabicDate=new Intl.DateTimeFormat('ar-SY-u-ca-gregory',dateFormat);
 const englishDate=new Intl.DateTimeFormat('en-GB',dateFormat);
 let firstDate=0,count=0,rendered=0;

 function showMoreDays(){
  const fragment=document.createDocumentFragment();
  const next=Math.min(rendered+31,count);
  for(;rendered<next;rendered++){
   const date=new Date(firstDate+rendered*dayMs);
   const item=document.createElement('li'),time=document.createElement('time');
   time.dateTime=date.toISOString().slice(0,10);
   if(window.MoshLanguage)window.MoshLanguage.setText(time,arabicDate.format(date),englishDate.format(date));
   else time.textContent=arabicDate.format(date);
   item.append(time);
   fragment.append(item);
  }
  list.append(fragment);
  more.hidden=rendered>=count;
 }

 function clearPreview(message){
  list.replaceChildren();
  list.hidden=true;
  more.hidden=true;
  if(window.MoshLanguage)window.MoshLanguage.setText(summary,message);
  else summary.textContent=message;
 }

 function update(){
  const from=start.value,to=end.value;
  if(!from||!to){clearPreview(chooseDates);return;}
  if(!start.validity.valid||!end.validity.valid){clearPreview('اختاري تواريخ إجازة صالحة.');return;}
  count=window.MoshR29Model.days(from,to);
  if(!count){clearPreview('تاريخ النهاية لازم يكون بنفس يوم البداية أو بعده.');return;}
  summary.innerHTML=hrProSystemCaption('عدد الأيام')+' <bdi>'+count+'</bdi>';
  firstDate=Date.parse(from+'T00:00:00Z');
  rendered=0;
  list.replaceChildren();
  list.hidden=false;
  showMoreDays();
 }

 const modal=summary.closest('.hr-pro-modal');
 for(const eventType of ['input','change']){
  modal.addEventListener(eventType,event=>{
   const field=event.target;
   if(field===start||field===end)update();
   else if(eventType==='input'&&field.matches('.m14-date-text')){
    const native=field.parentElement.querySelector('input[type=date]');
    if(native===start||native===end)clearPreview(chooseDates);
   }
  });
 }
 more.addEventListener('click',showMoreDays);
 update();
}
function hrProOpenRequestForm(type,mode='self',leaveDraft=null){if(type==='advance'&&mode==='self')return hrProOpenMonthlyAdvance();if(type==='attendance_correction')return mode==='hr'?hrProOpenAttendanceCorrection():undefined;const minLeaveDate=hrLeaveToday();const cfg=HR_PRO_REQUESTS[type];if(!cfg)return;const current=hrProCurrentProfile();const selfId=HR_LEAVE_REQUEST_TYPES.includes(type)?(window.MoshApi?.user?.employeeId||''):(current?.id||'');const employees=(state.staffProfiles||[]).filter(isStaffAssignable);const selfName=current?.name||currentUserDisplayName();const employeeField=mode==='self'?`<input id="hrReqEmployeeName" value="${esc(selfName)}" readonly><input id="hrReqEmployeeId" type="hidden" value="${esc(selfId)}">`:`<select id="hrReqEmployeeId" onchange="hrProSyncReqEmployee()"><option value="" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Choose an employee&quot;]}">اختر الموظف</option>${employees.map(p=>{
 const department=p.department||'';
 const label=p.name+' — '+department;
 const translatedDepartment=window.MoshHR13?.departmentTranslation(department)??department;
 const attributes=window.MoshLanguage?.translatedAttributes('label',label,null,p.name+' — '+translatedDepartment)??'';
 return `<option value="${esc(p.id)}"${attributes}>${esc(label)}</option>`;
 }).join('')}</select><input id="hrReqEmployeeName" type="hidden" value="">`;let fields='';if(['annual_leave','sick_leave'].includes(type))fields=`${hrProFormField('من تاريخ','hrReqStart','date',minLeaveDate)}${hrProFormField('إلى تاريخ','hrReqEnd','date',minLeaveDate)}`;else if(type==='hourly_leave')fields=`${hrProFormField('التاريخ','hrReqDate','date',minLeaveDate)}${hrProFormField('من الساعة','hrReqFrom','time')}${hrProFormField('إلى الساعة','hrReqTo','time')}`;else if(type==='attendance_correction')fields=`${hrProFormField('التاريخ','hrReqDate','date')}${hrProFormField('وقت الدخول الصحيح','hrReqFrom','time')}${hrProFormField('وقت الخروج الصحيح','hrReqTo','time')}`;else if(['advance','reward','deduction'].includes(type))fields=`${hrProFormField('المبلغ','hrReqAmount','number')}${hrProFormSelect('العملة','hrReqCurrency',['USD','SYP','EUR','AED','SAR','LBP','JOD','TRY','EGP'])}`;else if(type==='salary_certificate')fields=`${hrProFormField('موجهة إلى','hrReqTarget','text')}${hrProFormSelect('اللغة','hrReqLanguage',['العربية','الإنجليزية','العربية والإنجليزية'])}`;else if(type==='document_update')fields=`${hrProFormSelect('نوع التحديث','hrReqDocType',['هوية / جواز','عنوان وسكن','رقم هاتف','حساب بنكي','بيانات شخصية','وثيقة أخرى'])}<div class="hr-pro-form-field full"><label><span data-mosh-language-label="Required Documents"><span data-mosh-arabic-source>الوثائق المطلوبة</span></span></label><input id="hrReqDocuments" type="file" multiple required></div>`;else if(type==='recruitment')fields=`${hrProFormField('المسمى المطلوب','hrReqJob','text')}${hrProFormField('عدد الشواغر','hrReqHeadcount','number')}`;else if(type==='promotion')fields=`${hrProFormField('المسمى الجديد','hrReqJob','text')}${hrProFormField('الراتب / الزيادة المقترحة','hrReqAmount','number')}`;else if(type==='transfer')fields=`${hrProFormField('القسم الجديد','hrReqTarget','text')}`;else if(type==='secondment')fields=`${hrProFormField('الموقع / الجهة','hrReqTarget','text')}${hrProFormField('حتى تاريخ','hrReqEnd','date')}`;else if(type==='warning')fields=`${hrProFormSelect('الإجراء','hrReqTarget',HR_PRO_ACTION_OPTIONS.warning)}`;else if(type==='star_month')fields=`${hrProFormField('الشهر','hrReqTarget','month')}`;else if(type==='termination')fields=`${hrProFormField('آخر يوم عمل','hrReqEnd','date')}${hrProFormSelect('السبب','hrReqTarget',HR_PRO_ACTION_OPTIONS.termination)}`;
 const showLeaveDays=type==='annual_leave'||type==='sick_leave';
 if(showLeaveDays)fields+='<div class="hr-pro-form-field full"><label for="hrReqLeaveDays">'+hrProSystemCaption('أيام الإجازة')+'</label><div class="hr-pro-leave-preview"><output id="hrReqLeaveDays" for="hrReqStart hrReqEnd" aria-live="polite"></output><ul id="hrReqLeaveDayList" class="hr-pro-leave-day-list" role="list" hidden></ul><button id="hrReqLeaveDaysMore" type="button" class="btn" aria-controls="hrReqLeaveDayList" hidden>'+hrProSystemCaption('عرض المزيد من الأيام')+'</button></div></div>';
 if(type==='sick_leave')fields+=`<div class="hr-pro-form-field full"><label for="hrReqMedicalReport">${hrProSystemCaption('التقرير الطبي')}</label><input id="hrReqMedicalReport" type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" aria-describedby="hrReqMedicalHelp hrReqMedicalError" required><small id="hrReqMedicalHelp" class="muted">${hrProSystemCaption('أرفق تقريراً طبياً لإرسال الطلب إلى الموارد البشرية.')}</small><small id="hrReqMedicalError" role="alert" hidden></small></div>`;
 hrProShowModal(`<div class="hr-pro-modal-head"><div><h3>${hrProSystemCaption(cfg.label)}</h3><p>${hrProSystemCaption(cfg.description)}</p></div><button class="hr-pro-modal-close" onclick="hrProCloseModal()">×</button></div><div class="hr-pro-modal-body"><div class="hr-pro-form-grid"><div class="hr-pro-form-field full"><label><span data-mosh-language-label="Employee"><span data-mosh-arabic-source>الموظف</span></span></label>${employeeField}</div>${fields}<div class="hr-pro-form-field full"><label><span data-mosh-language-label="Reason / Details"><span data-mosh-arabic-source>السبب / التفاصيل</span></span></label><textarea id="hrReqReason" rows="4" placeholder="اكتب المعلومات اللازمة لاتخاذ القرار"${window.MoshLanguage?.translatedAttributes('placeholder','اكتب المعلومات اللازمة لاتخاذ القرار')??''}></textarea></div></div><div style="margin-top:12px"><div class="muted" style="font-size:12px"><span data-mosh-language-label="Workflow"><span data-mosh-arabic-source>المسار</span></span></div><div class="hr-pro-route">${(mode==='self'&&window.MoshApi?.user?.manageLeavePolicy&&HR_LEAVE_REQUEST_TYPES.includes(type)?['المدير التنفيذي']:cfg.route).map((x,i)=>`<span class="${i===0?'current':''}">${hrProSystemCaption(x)}</span>`).join('')}</div></div></div><div class="hr-pro-modal-foot">${type==='sick_leave'?'<p id="hrReqMedicalStatus" role="status" hidden></p>':''}<button class="btn" onclick="hrProCloseModal()"><span data-mosh-language-label="Cancel"><span data-mosh-arabic-source>إلغاء</span></span></button><button type="button" class="btn primary" ${type==='sick_leave'?'data-hr-medical-submit data-hr-needs-report':''} onclick="hrProSubmitRequest('${esc(type)}','${esc(mode)}')"><span data-mosh-language-label="Submit Request"><span data-mosh-arabic-source>إرسال الطلب</span></span></button></div>`);
 if(leaveDraft&&showLeaveDays){
  const root=document.getElementById('hrProModalRoot');
  const start=root.querySelector('#hrReqStart'),end=root.querySelector('#hrReqEnd');
  const reason=root.querySelector('#hrReqReason'),attachment=root.querySelector('#hrReqMedicalReport');
  start.value=leaveDraft.startDate||'';
  end.value=leaveDraft.endDate||'';
  reason.value=leaveDraft.reason||'';
  if(attachment&&leaveDraft.file){
   const files=new DataTransfer();
   files.items.add(leaveDraft.file);
   attachment.files=files.files;
  }
  const back=root.querySelector('.hr-pro-modal-foot .btn');
  back.dataset.hrStepBack='';
  if(window.MoshLanguage)window.MoshLanguage.setText(back,'رجوع');
  else window.MoshLanguage ? window.MoshLanguage.setText(back,'رجوع') : (back.textContent='رجوع');
  back.onclick=()=>{
   if(root.querySelector('.hr-pro-modal-foot .primary').disabled)return;
   hrProOpenLeavePicker({type,[type]:{startDate:start.value,endDate:end.value,reason:reason.value,file:attachment?.files[0]}});
  };
 }
 if(showLeaveDays)hrProShowLeaveDays();
 const report=document.getElementById('hrReqMedicalReport');
 if(report){
  const root=document.getElementById('hrProModalRoot');
  const button=root.querySelector('.hr-pro-modal-foot .primary');
  const error=root.querySelector('#hrReqMedicalError');
  const submit=button.onclick;
  button.toggleAttribute('data-hr-needs-report',!report.files.length);
  report.onchange=()=>{
   button.toggleAttribute('data-hr-needs-report',!report.files.length);
   report.removeAttribute('aria-invalid');
   hrProMedicalProgress(error,'');
  };
  button.onclick=event=>{
   if(report.files.length)return submit.call(button,event);
   report.setAttribute('aria-invalid','true');
   hrProMedicalProgress(error,'يجب إرفاق تقرير طبي.');
   report.scrollIntoView({block:'nearest'});
   report.focus({preventScroll:true});
   return false;
  };
 }
}
function hrProFormField(label,id,type='text',minimum=''){label=window.MoshLanguage?.markup(label)??label;return `<div class="hr-pro-form-field"><label>${label}</label><input id="${id}" type="${type}"${minimum?` min="${esc(minimum)}" data-hr-leave-date`:''}></div>`}
const HR_PRO_ACTION_OPTIONS={
 warning:['لفت نظر','إنذار أول','إنذار ثاني','إنذار ثالث','إخطار إنهاء'],
 termination:['استقالة','إنهاء عقد من الشركة','انتهاء مدة العقد','عدم اجتياز فترة التجربة','اتفاق متبادل','أخرى']
};
function hrProRequestTargetCaption(type,value){
 return HR_PRO_ACTION_OPTIONS[type]?.includes(value)?hrProSystemCaption(value):esc(value);
}
function hrProFormSelect(label,id,opts){label=window.MoshLanguage?.markup(label)??label;const renderOption=x=>window.MoshLanguage?.optionMarkup(x)??('<option>'+esc(x)+'</option>');return `<div class="hr-pro-form-field"><label>${label}</label><select id="${id}">${opts.map(renderOption).join('')}</select></div>`}
function hrProSyncReqEmployee(){const id=document.getElementById('hrReqEmployeeId')?.value||'';const p=getStaffProfileById(id);const n=document.getElementById('hrReqEmployeeName');if(n)n.value=p?.name||''}
async function hrProSubmitRequest(type,mode){const cfg=HR_PRO_REQUESTS[type];if(!cfg)return;const id=document.getElementById('hrReqEmployeeId')?.value||'';const p=id?getStaffProfileById(id):hrProCurrentProfile();const name=document.getElementById('hrReqEmployeeName')?.value||p?.name||currentUserDisplayName();if(mode!=='self'&&!id){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('اختر الموظف أولاً.'))??(window.MoshLanguage.uiCaption('اختر الموظف أولاً.',"Select an employee first.")))):(window.MoshLanguage?.english('اختر الموظف أولاً.') ?? 'اختر الموظف أولاً.'))));return}
const data={startDate:document.getElementById('hrReqStart')?.value||'',endDate:document.getElementById('hrReqEnd')?.value||'',date:document.getElementById('hrReqDate')?.value||'',fromTime:document.getElementById('hrReqFrom')?.value||'',toTime:document.getElementById('hrReqTo')?.value||'',amount:Number(document.getElementById('hrReqAmount')?.value||0),currency:document.getElementById('hrReqCurrency')?.value||'',target:document.getElementById('hrReqTarget')?.value||'',language:document.getElementById('hrReqLanguage')?.value||'',docType:document.getElementById('hrReqDocType')?.value||'',jobTitle:document.getElementById('hrReqJob')?.value||'',headcount:Number(document.getElementById('hrReqHeadcount')?.value||0)};
if(HR_LEAVE_REQUEST_TYPES.includes(type))return hrProSendLeaveRequest(type,mode,data);
if(type==='document_update'){const files=[...(document.getElementById('hrReqDocuments')?.files||[])];if(!files.length){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('ارفع وثيقة واحدة على الأقل.'))??(window.MoshLanguage.uiCaption('ارفع وثيقة واحدة على الأقل.',"At least raise one document.")))):(window.MoshLanguage?.english('ارفع وثيقة واحدة على الأقل.') ?? 'ارفع وثيقة واحدة على الأقل.'))));return false;}data.files=await Promise.all(files.map(async file=>{const key='HRREQ/'+crypto.randomUUID();await MoshApi.upload({blob:file,name:file.name,key,kind:'hr-request'});return {key,name:file.name,type:file.type,size:file.size};}));}const req={id:'HRR/'+Date.now()+'/'+Math.random().toString(36).slice(2,6),type,employeeId:String(p?.id||id||''),employeeName:name,department:p?.department||'',manager:p?.directManager||'',createdAt:new Date().toISOString(),createdDate:new Date().toISOString().slice(0,10),createdBy:currentUserDisplayName(),status:'pending',route:[...cfg.route],stageIndex:0,reason:document.getElementById('hrReqReason')?.value||'',data,history:[{action:'created',by:currentUserDisplayName(),time:new Date().toISOString(),stage:cfg.route[0]||''}]};state.hrProRequests.push(req);await save();hrProCloseModal();hrProUpdateEmployeeServiceStatus();if(document.getElementById('hrApp')?.classList.contains('active'))openHRPro('requests');}
function hrProOpenRequestDetails(id){const r=(state.hrProRequests||[]).find(x=>String(x.id)===String(id));if(!r)return;const targetLabel=({transfer:'القسم الجديد',secondment:'الموقع / الجهة',warning:'الإجراء',star_month:'الشهر',termination:'السبب'})[r.type]||'الجهة / القيمة';
 const endDateLabel=r.type==='termination'?'آخر يوم عمل':r.type==='secondment'?'حتى تاريخ':'إلى';
 const labels={startDate:'من',endDate:endDateLabel,date:'التاريخ',fromTime:'من الساعة',toTime:'إلى الساعة',amount:'المبلغ',currency:'العملة',target:targetLabel,language:'اللغة',docType:'نوع الوثيقة',jobTitle:r.type==='promotion'?'المسمى الجديد':'المسمى',headcount:'العدد'};
 const details=Object.entries(r.data||{}).filter(([key,v])=>!['medicalReportKey','profilePhotoKey','profilePhotoName'].includes(key)&&v!==''&&v!==0).map(([key,value])=>{
  const label=labels[key]?hrProSystemCaption(labels[key]):esc(key);
  const caption=key==='target'?hrProRequestTargetCaption(r.type,value):esc(value);
  return `<div><span class="muted">${label}</span><br><b>${caption}</b></div>`;
 }).join('');const photoPreview=hrProPhotoRequestButton(r);hrProShowModal(`<div class="hr-pro-modal-head"><div><h3>${hrProSystemCaption(hrProTypeLabel(r.type))}</h3><p>${esc(r.employeeName)} · ${hrProDate(r.createdDate)}</p></div><button class="hr-pro-modal-close" onclick="hrProCloseModal()">×</button></div><div class="hr-pro-modal-body"><div class="hr-pro-form-grid">${details||(photoPreview?'':'<div class="muted"><span data-mosh-language-label="There are no additional fields."><span data-mosh-arabic-source>لا توجد حقول إضافية.</span></span></div>')}${hrProMedicalReportButton(r)}${photoPreview}<div class="hr-pro-form-field full"><label><span data-mosh-language-label="Details"><span data-mosh-arabic-source>التفاصيل</span></span></label><div style="line-height:1.7">${esc(r.reason||'—')}</div></div></div><div style="margin-top:14px"><b><span data-mosh-language-label="Request Workflow"><span data-mosh-arabic-source>مسار الطلب</span></span></b>${hrProRouteHtml(r)}</div></div><div class="hr-pro-modal-foot">${hrProCanDecideRequest(r)?`<button class="btn" onclick="hrProRejectRequest('${esc(r.id)}')"><span data-mosh-language-label="Reject"><span data-mosh-arabic-source>رفض</span></span></button><button class="btn primary" onclick="hrProApproveRequest('${esc(r.id)}')"><span data-mosh-language-label="Approve Current Stage"><span data-mosh-arabic-source>اعتماد المرحلة الحالية</span></span></button>`:''}<button class="btn" onclick="hrProCloseModal()"><span data-mosh-language-label="Close"><span data-mosh-arabic-source>إغلاق</span></span></button></div>`);}
async function hrProApproveRequest(id){const r=(state.hrProRequests||[]).find(x=>String(x.id)===String(id));if(!r||r.status!=='pending'||(r.type==='profile_photo_change'&&!hrProCanDecideRequest(r)))return;r.history=r.history||[];r.history.push({action:'approved_stage',stage:hrProRequestStage(r),by:currentUserDisplayName(),time:new Date().toISOString()});if((r.stageIndex||0)>=(r.route||[]).length-1){r.status='approved';r.completedAt=new Date().toISOString();hrProApplyRequest(r)}else r.stageIndex=(r.stageIndex||0)+1;await save();hrProCloseModal();openHRPro('requests');hrProUpdateEmployeeServiceStatus()}
async function hrProRejectRequest(id){const r=(state.hrProRequests||[]).find(x=>String(x.id)===String(id));if(!r||(r.type==='profile_photo_change'&&!hrProCanDecideRequest(r)))return;const note=prompt(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('سبب الرفض:'))??(window.MoshLanguage.uiCaption('سبب الرفض:',"Reason for refusal:")))):(window.MoshLanguage?.english('سبب الرفض:') ?? 'سبب الرفض:'))),'');if(note===null)return;r.status='rejected';r.completedAt=new Date().toISOString();r.history=r.history||[];r.history.push({action:'rejected',stage:hrProRequestStage(r),by:currentUserDisplayName(),time:new Date().toISOString(),note});await save();hrProCloseModal();openHRPro('requests');hrProUpdateEmployeeServiceStatus()}
function hrProApplyRequest(){ /* Applied atomically by Laravel after final approval. */ }
function hrProShowModal(inner){hrProCloseModal();const d=document.createElement('div');d.id='hrProModalRoot';d.className='hr-pro-modal-backdrop';d.innerHTML=`<div class="hr-pro-modal">${inner}</div>`;d.addEventListener('click',e=>{if(e.target===d&&!d.hasAttribute('data-hr-request-pending'))hrProCloseModal()});document.body.appendChild(d)}
function hrProCloseModal(){document.getElementById('hrProModalRoot')?.remove()}
function hrProAddRequisition(){const title=prompt(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('المسمى الوظيفي المطلوب:'))??(window.MoshLanguage.uiCaption('المسمى الوظيفي المطلوب:',"Required job title:")))):(window.MoshLanguage?.english('المسمى الوظيفي المطلوب:') ?? 'المسمى الوظيفي المطلوب:'))),'');if(!title)return;const department=prompt(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('القسم:'))??(window.MoshLanguage.uiCaption('القسم:',"Department:")))):(window.MoshLanguage?.english('القسم:') ?? 'القسم:'))),'');const headcount=Math.max(1,Number(prompt(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('عدد الشواغر:'))??(window.MoshLanguage.uiCaption('عدد الشواغر:',"Number of vacancies:")))):(window.MoshLanguage?.english('عدد الشواغر:') ?? 'عدد الشواغر:'))),'1'))||1);state.hrRecruitmentRequisitions.push({id:'JOB/'+Date.now(),title,department,headcount,status:'open',approved:true,createdAt:new Date().toISOString(),createdBy:currentUserDisplayName(),candidates:[]});hrProSaveAndRefresh('recruitment')}
function hrProAddCandidate(jobId){const j=(state.hrRecruitmentRequisitions||[]).find(x=>String(x.id)===String(jobId));if(!j)return;const name=prompt(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('اسم المرشح:'))??(window.MoshLanguage.uiCaption('اسم المرشح:',"Name of candidate:")))):(window.MoshLanguage?.english('اسم المرشح:') ?? 'اسم المرشح:'))),'');if(!name)return;const contact=prompt(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('الهاتف أو البريد:'))??(window.MoshLanguage.uiCaption('الهاتف أو البريد:',"Telephone or post:")))):(window.MoshLanguage?.english('الهاتف أو البريد:') ?? 'الهاتف أو البريد:'))),'')||'';j.candidates=j.candidates||[];j.candidates.push({id:'CAN/'+Date.now(),name,contact,stage:'screening',createdAt:new Date().toISOString()});hrProSaveAndRefresh('recruitment')}
function hrProCycleRequisition(jobId){const j=(state.hrRecruitmentRequisitions||[]).find(x=>String(x.id)===String(jobId));if(!j)return;j.status=j.status==='closed'?'open':'closed';hrProSaveAndRefresh('recruitment')}
async function hrProDeleteRequisition(jobId){if(!confirm(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('حذف الشاغر وسجل مرشحيه؟'))??(window.MoshLanguage.uiCaption('حذف الشاغر وسجل مرشحيه؟',"Delete the vacancy and register its candidates?")))):(window.MoshLanguage?.english('حذف الشاغر وسجل مرشحيه؟') ?? 'حذف الشاغر وسجل مرشحيه؟')))))return;const before=(state.hrRecruitmentRequisitions||[]).length;state.hrRecruitmentRequisitions=(state.hrRecruitmentRequisitions||[]).filter(x=>String(x.id)!==String(jobId));if(state.hrRecruitmentRequisitions.length===before)return;await hrProSaveAndRefresh('recruitment')}
async function hrProDeleteRecognition(id){if(!confirm(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('حذف سجل التقدير؟'))??(window.MoshLanguage.uiCaption('حذف سجل التقدير؟',"Delete the record of appreciation?")))):(window.MoshLanguage?.english('حذف سجل التقدير؟') ?? 'حذف سجل التقدير؟')))))return;const before=(state.hrRecognition||[]).length;state.hrRecognition=(state.hrRecognition||[]).filter(x=>String(x.id)!==String(id));if(state.hrRecognition.length===before)return;await hrProSaveAndRefresh('performance')}
function hrProAddEvaluation(){const active=(state.staffProfiles||[]).filter(isStaffAssignable);if(!active.length){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('أضف موظفين أولاً.'))??(window.MoshLanguage.uiCaption('أضف موظفين أولاً.',"Add employees first.")))):(window.MoshLanguage?.english('أضف موظفين أولاً.') ?? 'أضف موظفين أولاً.'))));return}const name=prompt(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('اسم الموظف المراد تقييمه:'))??(window.MoshLanguage.uiCaption('اسم الموظف المراد تقييمه:',"Name of staff to be evaluated:")))):(window.MoshLanguage?.english('اسم الموظف المراد تقييمه:') ?? 'اسم الموظف المراد تقييمه:'))),'');const p=active.find(x=>String(x.name||'').trim()===String(name||'').trim());if(!p){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('لم يتم العثور على الموظف بهذا الاسم.'))??(window.MoshLanguage.uiCaption('لم يتم العثور على الموظف بهذا الاسم.',"The staff member was not found by that name.")))):(window.MoshLanguage?.english('لم يتم العثور على الموظف بهذا الاسم.') ?? 'لم يتم العثور على الموظف بهذا الاسم.'))));return}const score=Math.max(0,Math.min(100,Number(prompt(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('النتيجة من 100:'))??(window.MoshLanguage.uiCaption('النتيجة من 100:',"Result from 100:")))):(window.MoshLanguage?.english('النتيجة من 100:') ?? 'النتيجة من 100:'))),'80'))||0));const note=prompt(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('ملاحظات التقييم:'))??(window.MoshLanguage.uiCaption('ملاحظات التقييم:',"Evaluation observations:")))):(window.MoshLanguage?.english('ملاحظات التقييم:') ?? 'ملاحظات التقييم:'))),'')||'';p.evaluationRecords=p.evaluationRecords||[];p.evaluationRecords.push({id:'EVAL/'+Date.now(),date:new Date().toISOString().slice(0,10),score,note,by:currentUserDisplayName()});hrProSaveAndRefresh('performance')}
function hrProToggleClearance(id,key){const c=(state.hrOffboardingCases||[]).find(x=>String(x.id)===String(id));if(!c||!['hr','logistics','accounting','system'].includes(key))return;c[key]=!c[key];c.status=c.hr&&c.logistics&&c.accounting&&c.system?'closed':'open';if(c.status==='closed'){const p=c.employeeId?getStaffProfileById(c.employeeId):null;if(p){p.employmentStatus='resigned';p.active=false;p.resignationDate=c.lastWorkDay||new Date().toISOString().slice(0,10);p.resignationReason=c.reason||''}}hrProSaveAndRefresh('offboarding')}
function hrProSavePolicies(){state.hrSettings=state.hrSettings||{};state.hrSettings.annualLeaveDays=Math.max(0,Number(document.getElementById('hrSetAnnual')?.value||14));state.hrSettings.sickLeaveDays=Math.max(0,Number(document.getElementById('hrSetSick')?.value||14));state.hrSettings.warningValidityDays=Math.max(1,Number(document.getElementById('hrSetWarning')?.value||365));state.hrProSettings.workdayHours=Math.max(1,Number(document.getElementById('hrSetHours')?.value||8));hrProSaveAndRefresh('reports')}
function hrProUpdateEmployeeServiceStatus(){const el=document.getElementById('employeeServiceStatus');if(!el)return;const p=hrProCurrentProfile();const mine=(state.hrProRequests||[]).filter(r=>r.status==='pending'&&(p?String(r.employeeId)===String(p.id):r.employeeName===currentUserDisplayName()));el.innerHTML=mine.length?`لديك <b>${mine.length}</b> طلب قيد الإجراء · آخر حالة: ${esc(hrProRequestStage(mine[mine.length-1]))}`:'لا يوجد لديك طلبات معلقة حالياً.'}
const _v206ResetDepartmentLanding=resetDepartmentLanding;resetDepartmentLanding=function(app){_v206ResetDepartmentLanding(app);if(app==='hr'){const pro=document.getElementById('hrProContent');if(pro)pro.style.display='none'}};const _v206OpenDepartmentTasksPage=openDepartmentTasksPage;openDepartmentTasksPage=function(appId,department,containerId){if(appId==='hrApp'){const pro=document.getElementById('hrProContent');if(pro)pro.style.display='none'}return _v206OpenDepartmentTasksPage(appId,department,containerId)};const _v206OpenStaffWorkflowConfig=openStaffWorkflowConfig;openStaffWorkflowConfig=function(){const pro=document.getElementById('hrProContent');if(pro)pro.style.display='none';return _v206OpenStaffWorkflowConfig()};setTimeout(()=>{hrProUpdateEmployeeServiceStatus();},0);
