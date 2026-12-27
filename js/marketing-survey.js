// A survey draft stays in this editor until the server accepts its customer version.
(function(){
  'use strict';
  const M=window.MoshSurveyModel;
  const aiFileTitle='ملف العميل للذكاء الاصطناعي';
  const api=()=>window.MoshApi;
  const owner=()=>String(api()?.user?.id||'');
  const url='/marketing/surveys';
  const get=path=>api().request(path,{cache:'no-store'});
  const post=(path,body)=>api().request(path,{method:'POST',body});
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const btn=(action,title,cls='',extra='')=>`<button type="button" class="mqe-btn r35-ui-navigation ${cls}" data-mqe="${action}" ${extra}>${esc(title)}</button>`;
  const errorText=e=>e?.status===409?'تغيّر ملف العميل. حدّث الاستبيان قبل المتابعة.':e?.message||'تعذّر تنفيذ العملية. حاول مجدداً.';
  const date=v=>v?new Date(v).toLocaleDateString('ar-SY'):'';
  const names=ids=>ids.map(id=>M.index.get(id)?.branch.name).filter(Boolean).join('، ');
  const activity=c=>names(c.marketingProfile?.surveyBranches||c.industryBranches||[])||c.industry||'';
  const activeDialogs=new Set();
  function clearSession(){
    for(const d of activeDialogs){d.close();d.remove()}
    activeDialogs.clear();
    document.querySelector('dialog.msv-preview')?.close();
    document.querySelectorAll('[data-survey-editor]').forEach(el=>el.remove());
  }
  for(const type of ['mosh:logout-complete','mosh:session-expired'])document.addEventListener(type,clearSession);
  function modal(title,body,wide=false){
    const d=document.createElement('dialog');
    d.dir='rtl'; d.className='mqe-dialog'+(wide?' mqe-wide':'');
    d.setAttribute('aria-label',title);
    d.innerHTML=`<header class="mqe-row"><strong>${esc(title)}</strong>${btn('close','×','mqe-icon','aria-label="إغلاق"')}</header>
      <div class="mqe-body">${body}</div><div role="alert" class="mqe-error"></div>`;
    d.querySelector('[data-mqe=close]').onclick=()=>d.requestClose?d.requestClose():d.close();
    d.addEventListener('keydown',ev=>ev.stopPropagation());
    d.addEventListener('close',()=>{activeDialogs.delete(d);d.remove()},{once:true});
    activeDialogs.add(d);
    document.body.append(d); d.showModal();
    return d;
  }
  function message(d,e){d.querySelector('.mqe-error').textContent=errorText(e)}
  function copyBox(title,txt,link=false){
    const d=modal(title,`<p>${link?'رابط خاص بالعميل، صالح لإرسال واحد خلال ١٤ يوماً. انسخه قبل إغلاق النافذة.':'راجع المعلومات، ثم انسخ النص والصقه في أداة الذكاء الاصطناعي. لا يشمل النص الملاحظات الداخلية أو حقول التواصل.'}</p>
      <textarea aria-label="${esc(title)}" ${link?'readonly dir="ltr"':''} rows="${link?3:15}"></textarea>
      <div class="mqe-row">${btn('copy',link?'نسخ الرابط':'نسخ النص','mqe-primary')}${link&&navigator.share?btn('share','مشاركة الرابط'):''}</div>`);
    const area=d.querySelector('textarea');area.value=txt;
    d.querySelector('[data-mqe=copy]').onclick=async ev=>{
      const b=ev.currentTarget;
      try{await navigator.clipboard.writeText(area.value);b.textContent='تم النسخ'}
      catch{area.focus();area.select();message(d,Error('تم تحديد النص. استخدم أمر النسخ في جهازك.'))}
    };
    const share=d.querySelector('[data-mqe=share]');
    if(share)share.onclick=()=>navigator.share({title:'استبيان العميل',url:txt}).catch(e=>{if(e.name!=='AbortError')message(d,e)});
  }
  function pickBranches(current,commit){
    const ids=new Set(current);
    const d=modal('قطاع العميل وفروعه',`<div class="mqe-filters">
      <select aria-label="القطاع"><option value="">كل القطاعات</option>${M.sectors.map(s=>`<option value="${s.id}">${esc(s.name)}</option>`).join('')}</select>
      <input type="search" placeholder="ابحث عن نشاط أو فرع" aria-label="بحث عن نشاط"></div>
      <div class="mqe-selected"></div><div class="mqe-options"></div>
      <div class="mqe-row">${btn('apply','تطبيق','mqe-primary')}<small>يمكن اختيار أكثر من فرع</small></div>`);
    const list=d.querySelector('.mqe-options'),summary=d.querySelector('.mqe-selected'),select=d.querySelector('select'),search=d.querySelector('input');
    function draw(){
      const term=M.norm(search.value);
      summary.innerHTML=Array.from(ids,id=>btn('unpick',M.index.get(id).branch.name+' ×','','data-id="'+id+'"')).join('');
      list.innerHTML=M.sectors.filter(s=>!select.value||String(s.id)===select.value).map(s=>{
        const rows=s.branches.filter(b=>M.norm(s.name+' '+b.name).includes(term));
        return rows.length?`<b>${esc(s.name)}</b>${rows.map(b=>`<label><input type="checkbox" value="${b.id}" ${ids.has(b.id)?'checked':''}>${esc(b.name)}</label>`).join('')}`:'';
      }).join('')||'<p>لا توجد نتائج</p>';
    }
    search.oninput=select.onchange=()=>{draw();list.scrollTop=0};
    list.onchange=ev=>{
      const box=ev.target;
      if(box.checked)ids.add(box.value);else ids.delete(box.value);
      draw();
    };
    summary.onclick=ev=>{const b=ev.target.closest('[data-id]');if(b){ids.delete(b.dataset.id);draw()}};
    d.querySelector('[data-mqe=apply]').onclick=()=>{
      try{
        const chosen=Array.from(ids);
        if(chosen.length>25||M.generate(chosen).length>100)throw Error('قلّل عدد الفروع حتى لا يتجاوز الاستبيان ١٠٠ سؤال.');
        commit(chosen);d.close();
      }catch(e){message(d,e)}
    };
    draw();
  }
  function setupCreation(host){
    const input=host.querySelector('#newCustomerIndustry');
    if(!input||host.querySelector('[data-mqe=industry]'))return;
    input.insertAdjacentHTML('afterend',btn('industry','اختيار القطاع والفرع','mqe-industry'));
    const b=input.nextElementSibling;
    b.onclick=()=>pickBranches(input.surveyIds||[],ids=>{
      const old=names(input.surveyIds||[]);
      input.surveyIds=ids;
      if(!input.value.trim()||input.value===old)input.value=names(ids);
      b.textContent=names(ids)||'اختيار القطاع والفرع';
    });
  }
  function prepareCustomer(c,input){
    const ids=input?.surveyIds;
    if(!ids?.length)return;
    c.industryBranches=ids;
    if(!window.MoshMarketingClientUI?.canEdit())return;
    c.marketingProfile={...c.marketingProfile,surveyBranches:ids,discoveryQuestions:M.generate(ids)};
  }
  function canUseAssigned(){
    const u=api()?.user,p=u?.marketingEmployeePermissions;
    return !!(u&&u.active!==false&&!u.mustChange&&!u.marketingTasksOnly&&p?.view&&p?.details&&p?.status&&u.moduleOverrides?.marketing?.edit!==false);
  }
  async function openAssigned(){
    if(!canUseAssigned())return;
    const uid=owner();
    const d=modal('استبيانات العملاء',`<input aria-label="ابحث باسم العميل" type="search" placeholder="ابحث باسم العميل"><div class="mqe-options">جارٍ التحميل…</div>`);
    const search=d.querySelector('input'),list=d.querySelector('.mqe-options');
    try{
      const {customers}=await get(url+'/assigned');
      if(!d.open||owner()!==uid)return;
      search.oninput=()=>{list.innerHTML=customers.filter(c=>M.norm(c.name).includes(M.norm(search.value)))
        .map(c=>btn('open',c.name,'','data-id="'+esc(c.id)+'"')).join('')||'<p>لا توجد نتائج</p>'};
      search.oninput();search.focus();
      list.onclick=async ev=>{
        const b=ev.target.closest('[data-id]');if(!b||list.inert||owner()!==uid)return;
        list.inert=true;
        try{
          const c=await get(url+'/assigned?customerId='+encodeURIComponent(b.dataset.id));
          if(!d.open||owner()!==uid)return;
          const editor=modal(c.name,'<section data-survey-editor></section>',true);
          const ctl=mount(editor.querySelector('section'),c,{assigned:true,edit:true});
          editor.oncancel=ev=>{if(!ctl.leave())ev.preventDefault()};
          editor.querySelector('[data-mqe=close]').onclick=()=>{if(ctl.leave())editor.close()};
        }catch(e){message(d,e)}finally{list.inert=false}
      };
    }catch(e){list.textContent=errorText(e)}
  }

  function mount(root,initial,options={}){
    const {assigned=false,edit=false,defaults=defaultQuestions}=options;
    const uid=owner(),id=String(initial.id),query='?customerId='+encodeURIComponent(id);
    let customer=initial,version=initial._version,draft=M.profile(customer,defaults),lock=null,status={},busy=false,dirty=false;
    let undo=[],moving=null,missing=false,invitation=null;
    const rows=()=>draft.discoveryQuestions;
    const current=()=>({...customer,marketingProfile:{...customer.marketingProfile,...draft}});
    const alive=()=>root.isConnected&&owner()===uid;
    const editable=()=>edit&&lock?.locked===false;
    const leave=()=>!busy&&(!dirty||confirm('لديك تعديلات غير محفوظة. هل تريد الخروج وتجاهلها؟'));
    const find=id=>rows().find(q=>q.id===id);
    const node=id=>root.querySelector('[data-qid="'+CSS.escape(id)+'"]');
    function contactSaved(saved,expected){
      if(!alive()||String(saved.customerId)!==id)return;
      if(!dirty)return run(()=>load(true));
      if(Number(expected)!==Number(version)){
        notice('هناك تغييرات أحدث على الملف. حدّث البيانات قبل الحفظ.',true);
        return;
      }
      version=saved._version;
      customer={...customer,_version:version};
    }
    function notice(txt,bad=false){
      const n=root.querySelector('[role=status]');
      if(!n)return;
      n.textContent=txt; n.classList.toggle('mqe-error',bad);
      if(bad)n.scrollIntoView({block:'nearest'});
    }
    function stats(){
      const n=rows().filter(q=>q.answer.trim()).length;
      root.querySelector('[data-count]').textContent=`${n} من ${rows().length} إجابة`;
      const undoButton=root.querySelector('[data-mqe=undo]');
      if(undoButton)undoButton.hidden=!undo.length;
    }
    function change(){
      if(!dirty)notice('تعديلات غير محفوظة');
      dirty=true; stats();
    }
    function draw(){
      const write=editable(),locked=lock?.locked,canRequest=edit&&locked&&!lock.pending;
      const state=locked?(lock.pending?'مكتمل · طلب التعديل بانتظار القرار':'مكتمل · مقفل'):write?'مفتوح للتعديل':edit?'جارٍ التحقق من الصلاحية…':'للقراءة';
      const active=status.status==='active';
      const linkState=active?'الرابط فعّال حتى '+date(status.expiresAt):({submitted:'وصلت إجابات العميل',expired:'انتهت صلاحية الرابط',stale:'تغيّر الاستبيان. أنشئ رابطاً جديداً',revoked:'أُلغي الرابط'})[status.status];
      root.innerHTML=`<div class="mqe" dir="rtl">
        <div class="mqe-row mqe-tools">
          <div class="mqe-title"><h2>استبيان العميل</h2><span data-count></span>
            <span class="mqe-state ${locked?'closed':''}">${state}</span></div>
          <div class="mqe-actions">
            ${write?btn('preview','رابط العميل','mqe-primary mqe-link')+btn('save','حفظ'):btn('prompt',aiFileTitle)}
            <details class="mqe-more"><summary aria-label="المزيد من خيارات الاستبيان" title="المزيد">•••</summary>
              <div>
                ${write?btn('prompt',aiFileTitle)+btn('templates','قوالبي')+(!assigned?btn('next','حفظ ومتابعة'):'')+btn('complete','اكتمل'):''}
                ${assigned&&!customer.customerPrivate?(window.MoshCustomerContacts?.button?.(id)||''):''}
                ${lock?.canManage?btn('history','سجل النسخ'):''}
                ${active&&write?btn('revoke','إلغاء الرابط'):''}
                ${btn('refresh','تحديث')}
              </div>
            </details>
          </div>
        </div>
        ${locked?`<div class="mqe-row mqe-lock"><span>${esc(lock.completedBy)} · ${date(lock.completedAt)}</span>
          ${lock.pending?`<span>طلب من ${esc(lock.requestedBy)} · ${esc(lock.reason)}</span>`:lock.decision==='reject'?'رُفض الطلب السابق '+esc(lock.decisionReason):''}
          ${canRequest?btn('request','طلب تعديل'):''}${lock.canDecide?btn('approve','الموافقة على التعديل','mqe-primary')+btn('reject','رفض'):''}</div>`:''}
        <div class="mqe-filters"><label>الاسم الظاهر للعميل<input data-alias maxlength="250" value="${esc(draft.surveyName)}" placeholder="${esc(customer.name)}" ${write?'':'readonly'}></label>
          <label>نشاط العميل${write?btn('branches',names(draft.surveyBranches)||'اختيار القطاع والفرع'):`<span>${esc(names(draft.surveyBranches)||customer.industry||'—')}</span>`}</label></div>
        <div class="mqe-row mqe-options-bar">
          ${write?btn('add','+ إضافة سؤال','mqe-light')+btn('undo','تراجع عن الحذف','mqe-light'):''}
          ${btn('filter',missing?'عرض الكل':'بلا إجابة','mqe-light')}
          ${linkState?`<small>${esc(linkState)}</small>`:''}
          ${assigned&&customer.customerPrivate?'<small>عميل خاص</small>':''}
          <span role="status">${dirty?'تعديلات غير محفوظة':''}</span>
        </div>
        <div class="mqe-list"></div>
        ${write?'<div class="mqe-row mqe-end">'+btn('append','+ إضافة سؤال','mqe-light')+btn('complete','اكتمل')+'</div>':''}
      </div>`;
      renderRows();
    }
    function renderRows(){
      let last='',html='';
      const write=editable(),c=current();
      rows().forEach((q,i)=>{
        if(missing&&q.answer.trim())return;
        const g=M.text(q.group,c);
        if(g&&g!==last)html+=`<h3>${esc(g)}</h3>`;
        last=g;
        html+=`<article class="mqe-item" data-qid="${esc(q.id)}">
          <div class="mqe-row">${write&&!missing?btn('move','⠿','mqe-grip','title="اسحب لترتيب السؤال أو استخدم Alt مع سهم الأعلى أو الأسفل" aria-label="ترتيب السؤال '+(i+1)+'"'):''}
          <b>${i+1}</b><textarea rows="1" data-question maxlength="1000" aria-label="السؤال ${i+1}" placeholder="اكتب السؤال هنا" ${write?'':'readonly'}>${esc(M.text(q.question,c))}</textarea>
          ${write?`<label class="mqe-required"><input type="checkbox" data-required ${q.required?'checked':''}>إجباري</label>${btn('delete','×','mqe-icon','title="حذف السؤال" aria-label="حذف السؤال '+(i+1)+'"')}`:q.required?'<small>إجباري</small>':''}</div>
          <div class="mqe-fields">
            <textarea data-answer rows="2" maxlength="3000" aria-label="الإجابة ${i+1}" placeholder="إجابة العميل" ${write?'':'readonly'}>${esc(q.answer)}</textarea>
            ${write||q.internalNote?`<details ${q.internalNote?'open':''}><summary>ملاحظة داخلية</summary>
               <textarea data-note rows="2" maxlength="3000" aria-label="ملاحظة داخلية ${i+1}" placeholder="للفريق فقط" ${write?'':'readonly'}>${esc(q.internalNote)}</textarea></details>`:''}
          </div></article>`;
      });
      root.querySelector('.mqe-list').innerHTML=html||'<p>لا توجد أسئلة هنا.</p>';
      stats();
      if(!CSS.supports('field-sizing','content'))root.querySelectorAll('[data-question]').forEach(fit);
    }
    function fit(el){
      if(!CSS.supports('field-sizing','content')){el.style.height='auto';el.style.height=el.scrollHeight+4+'px'}
    }
    function add(){
      if(!editable()||busy)return;
      if(rows().length>=100)return notice('وصلت للحدّ الأقصى وهو ١٠٠ سؤال.',true);
      const id='q-'+crypto.randomUUID();
      rows().push({id,group:'أسئلة إضافية',question:'',answer:'',internalNote:'',required:false,custom:true});
      missing=false;renderRows();change();focus(id);
    }
    function focus(id){
      const el=node(id)?.querySelector('[data-question]');if(!el)return;
      el.focus();el.scrollIntoView({block:'center'});
    }
    function remove(id){
      if(!editable()||busy)return;
      const q=find(id);
      if(!q||(q.answer.trim()||q.internalNote.trim())&&!confirm('حذف هذا السؤال مع إجابته وملاحظته؟'))return;
      const i=rows().indexOf(q);
      rows().splice(i,1);undo.push({q,i});renderRows();change();
    }
    function reorder(from,to){
      if(!editable()||busy||missing||from===to||from<0||to<0||to>=rows().length)return;
      const [q]=rows().splice(from,1);rows().splice(to,0,q);
      renderRows();change();
      node(q.id).querySelector('[data-mqe=move]').focus({preventScroll:true});
      node(q.id).scrollIntoView({block:'nearest'});
    }
    root.onpointerdown=ev=>{
      const grip=ev.target.closest('[data-mqe=move]');
      if(!grip||ev.button!==0||moving)return;
      ev.preventDefault();grip.setPointerCapture(ev.pointerId);
      const source=grip.closest('article');
      source.classList.add('mqe-moving');
      moving={source,pointer:ev.pointerId,from:rows().indexOf(find(source.dataset.qid))};
    };
    root.onpointermove=ev=>{
      if(!moving||ev.pointerId!==moving.pointer)return;
      const scroller=root.closest('.mqe-body')||document.scrollingElement;
      const rect=scroller===document.scrollingElement?{top:0,bottom:innerHeight}:scroller.getBoundingClientRect();
      if(ev.clientY<rect.top+50)scroller.scrollTop-=16;
      if(ev.clientY>rect.bottom-50)scroller.scrollTop+=16;
      const target=document.elementFromPoint(ev.clientX,ev.clientY)?.closest('[data-qid]');
      if(!target||!root.contains(target))return;
      moving.target?.classList.remove('mqe-before','mqe-after');
      moving.target=target;moving.to=rows().indexOf(find(target.dataset.qid));
      if(moving.to!==moving.from)target.classList.add(moving.to<moving.from?'mqe-before':'mqe-after');
    };
    root.onpointerup=root.onpointercancel=root.onlostpointercapture=ev=>{
      if(!moving||ev.pointerId!==moving.pointer)return;
      const {source,target,from,to}=moving;moving=null;
      source.classList.remove('mqe-moving');target?.classList.remove('mqe-before','mqe-after');
      if(ev.type==='pointerup'&&target)reorder(from,to);
    };
    root.onkeydown=ev=>{
      const menu=root.querySelector('.mqe-more[open]');
      if(ev.key==='Escape'&&menu){ev.preventDefault();ev.stopPropagation();menu.open=false;menu.querySelector('summary').focus();return}
      if(ev.altKey&&ev.target.matches('[data-mqe=move]')&&['ArrowUp','ArrowDown'].includes(ev.key)){
        ev.preventDefault();
        const i=rows().indexOf(find(ev.target.closest('article').dataset.qid));
        reorder(i,i+(ev.key==='ArrowUp'?-1:1));
      }
    };
    root.onfocusin=root.onfocusout=ev=>{
      if(!editable()||!ev.target.matches('[data-question]'))return;
      const q=find(ev.target.closest('article').dataset.qid);
      if(!q)return;
      ev.target.value=ev.type==='focusin'?q.question:M.text(q.question,current());fit(ev.target);
    };
    root.oninput=ev=>{
      if(!editable()||busy)return;
      const el=ev.target;
      if(el.matches('[data-alias]')){
        draft.surveyName=el.value;
        const c=current();
        root.querySelectorAll('[data-question]').forEach(input=>{
          input.value=M.text(find(input.closest('article').dataset.qid).question,c);fit(input);
        });
      }else{
        const q=find(el.closest('[data-qid]')?.dataset.qid);if(!q)return;
        if(el.matches('[data-answer]'))q.answer=el.value;
        else if(el.matches('[data-note]'))q.internalNote=el.value;
        else if(el.matches('[data-required]'))q.required=el.checked;
        else if(el.matches('[data-question]')){q.question=el.value;q.custom=true;fit(el)}
        else return;
      }
      change();
    };

    function setCustomer(saved){
      if(!alive()||String(saved?.id)!==id||!saved._version)throw Error('تعذّر تحديث ملف العميل.');
      customer=saved;version=saved._version;
      draft=M.profile(saved,defaults);dirty=false;undo=[];
    }
    async function load(force=false){
      if(!edit){
        if(force&&!assigned) setCustomer(api().acceptCreatedCustomer(await get('/customers/'+encodeURIComponent(id)),uid));
        draw();return;
      }
      const [state,link]=await Promise.all([get(url+'/lock'+query),get(url+'/status'+query)]);
      if(!alive())return;
      if(force||Number(version)!==Number(state._version)){
        const c=await get(assigned?url+'/assigned'+query:'/customers/'+encodeURIComponent(id));
        if(Number(c._version)!==Number(state._version))throw Error('تغيّر الملف أثناء فتحه. اضغط تحديث.');
        setCustomer(assigned?c:api().acceptCreatedCustomer(c,uid));
      }
      lock=state;status=link;
      if(link.status!=='active'||link.createdAt!==invitation?.createdAt)invitation=null;
      draw();
      options.sync?.(customer);
    }
    async function run(fn){
      if(!alive()||busy)return;
      busy=true;root.inert=true;
      try{await fn()}catch(e){if(alive())notice(errorText(e),true)}
      finally{busy=false;root.inert=false}
    }
    function validate(){
      if(!rows().length)throw Error('أضف سؤالاً واحداً على الأقل.');
      const invalid=rows().find(q=>!q.question.trim()||q.question.length>1000);
      if(invalid){missing=false;renderRows();focus(invalid.id);throw Error('أكمل نص السؤال بحد أقصى ١٠٠٠ حرف.')}
      if(!M.company(current()))throw Error('اكتب اسم العميل أولاً.');
    }
    async function save(){
      if(!editable()||!alive())throw Error('التعديل غير متاح.');
      validate();
      const m=customer.marketingProfile;
      // Do not create a revision when only JSON key order differs. Legacy rows
      // with no stable ID still have to be normalized before a link is generated.
      if(!dirty&&m?.discoveryQuestions?.length===rows().length&&rows().every((q,i)=>{
        const old=m.discoveryQuestions[i];
        return old?.id===q.id&&old.question===q.question&&(old.group||'')===q.group
          && (old.required??false)===q.required && (old.answer??'')===q.answer;
      }))return;
      const data={surveyName:draft.surveyName.trim(),surveyBranches:draft.surveyBranches,discoveryQuestions:rows().map(q=>({...q,question:q.question.trim()}))};
      const saved=assigned?await post(url+'/draft',{customerId:id,_version:version,requestId:crypto.randomUUID(),...data})
        :await api().updateCustomer(id,{marketingProfile:{...m,...data,updatedAt:new Date().toISOString(),updatedBy:api().user.name}},version,crypto.randomUUID(),uid);
      setCustomer(saved);
      if(status.status==='active')status=await get(url+'/status'+query);
      if(status.status!=='active'||status.createdAt!==invitation?.createdAt)invitation=null;
      draw();options.sync?.(customer);notice('تم الحفظ');
    }
    function preview(){
      validate();
      const view=M.preview(current());
      if(!view.questions.length)throw Error('كل الأسئلة مجابة. يمكنك الضغط على «اكتمل».');
      const d=window.MoshSurveyPublic.preview(view);
      const bar=d.querySelector('.msv-bar');
      const close=bar.querySelector('button');
      close.textContent='×';close.setAttribute('aria-label','إغلاق المعاينة');
      const active=status.status==='active',reuse=active&&invitation&&!dirty;
      bar.classList.add('mqe-share-bar');
      const title=reuse?'نسخ الرابط':active?'إنشاء رابط بديل':'نسخ رابط العميل';
      const info=active&&!reuse?'إصدار رابط جديد يُلغي الرابط السابق':reuse?'فعّال حتى '+date(status.expiresAt):'صالح ١٤ يوماً لإرسال واحد';
      bar.insertAdjacentHTML('afterbegin',`<div><strong>معاينة رابط العميل</strong><small role="status">${esc(info)}</small></div>
        ${btn('issue',title,'mqe-primary mqe-link')}`);
      const issue=bar.querySelector('[data-mqe=issue]'),hint=bar.querySelector('small');
      let generated=reuse?invitation.href:'';
      d.addEventListener('cancel',ev=>{if(issue.disabled)ev.preventDefault()});
      issue.onclick=()=>{
        if(!alive()||busy||issue.disabled)return;
        if(!generated&&active&&!confirm('سيُلغى الرابط السابق. إنشاء رابط جديد ونسخه؟'))return;
        issue.disabled=close.disabled=true;
        issue.textContent='جارٍ التجهيز…';
        run(async()=>{
          try{
            if(generated){
              const fresh=await get(url+'/status'+query);
              if(fresh.status!=='active'||fresh.createdAt!==invitation?.createdAt){
                invitation=null;status=fresh;d.close();await load(true);
                notice('تغيّرت حالة الرابط. راجع الاستبيان قبل مشاركته.',true);
                return;
              }
            }else{
              await save();
              if(!alive()||!d.open)return;
              const {token,...link}=await post(url,{customerId:id,_version:version});
              if(!alive())return;
              if(!/^[0-9a-f]{64}$/.test(token))throw Error('تعذر إنشاء الرابط.');
              status=link;
              const target=new URL('pages/marketing-survey.html',document.baseURI);target.hash=token;
              generated=target.href;invitation={href:generated,createdAt:link.createdAt};
              draw();
            }
            if(!alive()||!d.open)return;
            try{
              await navigator.clipboard.writeText(generated);
              issue.textContent='تم نسخ الرابط';
              hint.textContent='الصق الرابط في محادثة العميل';
              if(navigator.share&&!bar.querySelector('[data-mqe=share]')){
                issue.insertAdjacentHTML('afterend',btn('share','مشاركة'));
                bar.querySelector('[data-mqe=share]').onclick=()=>navigator.share({title:'استبيان العميل',url:generated}).catch(e=>{if(e.name!=='AbortError')hint.textContent=errorText(e)});
              }
            }catch{
              issue.textContent='نسخ الرابط';d.close();
              copyBox('رابط استبيان '+M.company(current()),generated,true);
            }
          }catch(e){
            hint.textContent=errorText(e);issue.textContent=title;
          }finally{issue.disabled=close.disabled=false}
        });
      };
    }
    async function templates(){
      const path='/marketing/templates';
      let {templates:items}=await get(path);
      if(!alive())return;
      const d=modal('قوالبي',`<p>يحفظ القالب الأسئلة وحدها. تأكّد من حذف أي معلومات خاصة من نص السؤال.</p>
        <div class="mqe-row"><input maxlength="120" placeholder="اسم القالب" aria-label="اسم القالب">${btn('store','حفظ الأسئلة كقالب')}</div>
        <div class="mqe-templates"></div>`);
      const list=d.querySelector('.mqe-templates'),name=d.querySelector('input');
      const display=()=>{list.innerHTML=items.map((item,i)=>`<div class="mqe-row" data-index="${i}"><strong>${esc(item.name)}</strong>
        ${btn('use','تطبيق')}${btn('drop','حذف')}</div>`).join('')||'<p>لا توجد قوالب محفوظة.</p>'};
      display();
      d.querySelector('.mqe-body').onclick=async ev=>{
        const a=ev.target.closest('[data-mqe]')?.dataset.mqe;if(!a||!alive()||d.inert)return;
        const item=items[ev.target.closest('[data-index]')?.dataset.index];
        d.inert=true;d.querySelector('.mqe-error').textContent='';
        try{
          if(a==='store'){
            if(!name.value.trim())throw Error('اكتب اسم القالب.');
            validate();
            items=(await post(path,{name:name.value.trim(),questions:M.templateFields(rows(),current())})).templates;
            name.value='';
          }else if(a==='use'){
            draft.discoveryQuestions=M.combine(rows(),M.normalized(item.questions),true);
            missing=false;undo=[];draw();change();d.close();
          }else if(a==='drop'&&confirm('حذف القالب من قوالبك؟')){
            items=(await api().request(path+'/'+encodeURIComponent(item.id),{method:'DELETE'})).templates;
          }
          display();
        }catch(e){message(d,e)}finally{d.inert=false}
      };
    }
    async function transition(action,reason=''){
      if(action==='complete'){
        if(!rows().some(q=>q.answer.trim())||rows().some(q=>q.required&&!q.answer.trim()))
          throw Error('أدخل إجابة واحدة على الأقل وأكمل الأسئلة الإجبارية.');
        if(!confirm('حفظ الاستبيان وإقفاله؟ أي تعديل لاحق يحتاج موافقة مدير التسويق.'))return;
        await save();
      }
      if(!alive())return;
      const state=await post(url+'/lock',{action,customerId:id,_version:version,reason});
      if(!alive())return;
      lock=state;version=state._version;
      customer={...customer,_version:version};
      if(!assigned)api().acceptCreatedCustomer(customer,uid);
      if(lock.locked){invitation=null;if(status.status==='active')status={}}
      draw();options.sync?.(customer);
    }
    function requestEdit(){
      const d=modal('طلب تعديل الاستبيان',`<textarea rows="3" maxlength="1000" aria-label="سبب التعديل" placeholder="ما الذي يحتاج إلى تعديل؟"></textarea>
        ${btn('send','إرسال لمدير التسويق','mqe-primary')}`);
      d.querySelector('[data-mqe=send]').onclick=()=>{
        const reason=d.querySelector('textarea').value.trim();
        if(!reason)return message(d,Error('اكتب سبب التعديل.'));
        d.close();run(()=>transition('request',reason));
      };
    }
    root.onclick=ev=>{
      const menu=root.querySelector('.mqe-more');
      if(menu&&!ev.target.closest('.mqe-more summary'))menu.open=false;
      const b=ev.target.closest('[data-mqe],[data-customer-contacts]');if(!b||busy||!alive())return;
      if(b.hasAttribute('data-customer-contacts')){
        ev.stopPropagation();
        window.MoshCustomerContacts.open(id,contactSaved);return;
      }
      const a=b.dataset.mqe;
      if(a==='refresh'){if(leave())run(()=>load(true));return}
      if(a==='prompt'){copyBox(aiFileTitle,M.prompt(current()));return}
      if(a==='filter'){missing=!missing;draw();return}
      if(a==='history'&&lock?.canManage){
        if(dirty)return notice('احفظ التعديلات قبل فتح سجل النسخ.',true);
        window.MoshSurveyReview.history(id,customer.name,version,()=>run(()=>load(true)));return;
      }
      if(a==='request'&&lock?.locked&&!lock.pending)return requestEdit();
      if((a==='approve'||a==='reject')&&lock?.canDecide){
        if(confirm(a==='approve'?'إعادة فتح الاستبيان للتعديل حتى اكتماله مجدداً؟':'رفض طلب التعديل؟'))run(()=>transition(a));
        return;
      }
      if(!editable())return;
      if(a==='add'||a==='append')return add();
      if(a==='delete')return remove(b.closest('[data-qid]').dataset.qid);
      if(a==='undo'&&undo.length){
        if(rows().length>=100)return notice('الحدّ الأقصى ١٠٠ سؤال.',true);
        const {i,q}=undo.pop();rows().splice(i,0,q);missing=false;renderRows();change();return;
      }
      if(a==='branches')return pickBranches(draft.surveyBranches,ids=>{
        if(!alive())return;
        draft.discoveryQuestions=M.combine(rows(),M.generate(ids));draft.surveyBranches=ids;
        missing=false;undo=[];draw();change();
      });
      if(a==='templates')return run(templates);
      if(a==='save'||a==='next')return run(async()=>{await save();if(a==='next'&&alive())options.next?.()});
      if(a==='complete')return run(()=>transition('complete'));
      if(a==='preview'){try{preview()}catch(e){notice(errorText(e),true)}return}
      if(a==='revoke'&&confirm('إلغاء رابط العميل الحالي؟'))run(async()=>{status=await post(url+'/revoke',{customerId:id});invitation=null;draw()});
    };
    root.survey={leave,contactSaved,add,focus,remove,save:next=>run(async()=>{await save();if(next)options.next?.()})};
    draw();
    if(edit)run(()=>load());
    return root.survey;
  }
  const defaultQuestions=window.MoshMarketingV33?.defaultQuestions||[];
  window.MoshSurvey={mount,text:M.text,activity,canUseAssigned,openAssigned,setupCreation,prepareCustomer};
})();
