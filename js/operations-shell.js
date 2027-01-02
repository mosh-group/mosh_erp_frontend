/* Connect the service-request UI to the ERP shell without replacing the task
 * queue, stock receipts, or older purchase records. Older APIs omit the flag. */
(() => {
  'use strict';
  const api=window.MoshApi;
  const by=id=>document.getElementById(id);
  const active=()=>api?.user?.id && api.operationsRequests?.enabled && window.OperationsRequests;
  const tr=(ar,en)=>document.documentElement.lang==='en'?en:ar;
  let mountedWorker='',scheduled=0;
  const small=window.matchMedia('(max-width: 1250px)');

  function tools(){
    const menu=by('topAccount'), activity=by('topActivity');
    if(menu && activity){
      let mine=by('opsMyRequests');
      if(!mine){
        mine=document.createElement('button');
        mine.type='button';
        mine.id='opsMyRequests';
        mine.className='btn ghost r35-ui-navigation';
        mine.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.7" aria-hidden="true"><path d="M3 14V5h18v14H3v-5h5l2 3h4l2-3h5M7 9h10"/></svg><span></span>';
        mine.addEventListener('click',()=>{
          if(menu.matches(':popover-open'))menu.hidePopover();
          if(active())window.OperationsRequests.mine();
        });
      }
      mine.lastElementChild.textContent=tr('طلباتي','My requests');
      if(small.matches){
        if(mine.parentNode!==menu)menu.prepend(mine);
      }else if(mine.parentNode!==activity)activity.prepend(mine);
    }
    const admin=by('r24ToolsMenu') || by('m16AdminRail');
    if(admin && api.operationsRequests.configure && !by('opsAuthoritySettings')){
      const b=document.createElement('button');
      b.id='opsAuthoritySettings';
      b.type='button';
      b.textContent=tr('مستويات الموافقات المالية','Financial approval limits');
      b.addEventListener('click',()=>{
        if(admin.id==='r24ToolsMenu')admin.hidden=true;
        if(active())window.OperationsFinance.settings();
      });
      admin.prepend(b);
    }
  }

  function staffBoard(area,host){
    if(!active() || !host || !['logistics','purchases'].includes(area))return;
    if(host.querySelector(':scope > [data-operations-board]'))return;
    if(area==='logistics' && api.operationsRequests.worker && !api.operationsRequests.logisticsMember)return;
    const slot=document.createElement('div');
    slot.className='ops-board-slot';
    slot.dataset.operationsBoard=area==='purchases'?'purchase':'logistics';
    host.prepend(slot);
    window.OperationsRequests.board(slot.dataset.operationsBoard,slot);
  }

  function mount(forceWorker=false){
    if(!active())return;
    document.documentElement.classList.add('ops-enabled');
    tools();
    const dashboard=by('dashboardApp');
    if(dashboard?.classList.contains('active')){
      let home=by('opsHome');
      if(!home){
        home=document.createElement('div');
        home.id='opsHome';
        home.innerHTML='<div id="opsWorkerDesk"></div><div id="opsHomeRequests"></div>';
        const target=by('employeeSpaceV11') || by('dashboardDepartments');
        if(target)target.before(home);
        else dashboard.append(home);
      }
      window.OperationsRequests.home(by('opsHomeRequests'));
      const desk=by('opsWorkerDesk');
      if(api.operationsRequests.worker && (forceWorker || mountedWorker!==api.user.id || !desk.firstElementChild)){
        mountedWorker=api.user.id;
        window.OperationsDispatch.desk(desk);
      }else if(!api.operationsRequests.worker)desk.replaceChildren();
    }
    for(const area of ['logistics','purchases']){
      const section=by(area+'App');
      if(!section?.classList.contains('active'))continue;
      if(section.classList.contains('auth38-task-only')){
        staffBoard(area,by('auth38EmployeeTasksHost_'+area));
        continue;
      }
      const board=section.querySelector('.db9');
      if(board && !board.querySelector('[data-operations-board]') && !board.closest('[hidden]')){
        const slot=document.createElement('div');
        slot.className='o18-home ops-board-slot';
        slot.dataset.operationsBoard=area==='purchases'?'purchase':'logistics';
        const anchor=board.querySelector(':scope > .db9-heading');
        if(anchor)anchor.after(slot);else board.prepend(slot);
        window.OperationsRequests.board(slot.dataset.operationsBoard,slot);
      }
    }
  }

  function schedule(){
    if(!active()||scheduled)return;
    scheduled=requestAnimationFrame(()=>{scheduled=0;mount();});
  }
  function cleanup(){
    if(scheduled)cancelAnimationFrame(scheduled);
    scheduled=0;mountedWorker='';
    document.documentElement.classList.remove('ops-enabled');
    for(const id of ['opsMyRequests','opsAuthoritySettings','opsHome'])by(id)?.remove();
    document.querySelectorAll('[data-operations-board]').forEach(el=>el.remove());
  }
  function changed(){
    if(!active())return;
    mount(true);
    window.OperationsRequests.refresh();
    window.MoshGovernance34?.poll?.()?.catch(()=>{});
  }
  for(const event of ['mosh:logout-complete','mosh:session-expired','mosh:account-changed'])document.addEventListener(event,cleanup);
  document.addEventListener('mosh:operations-worker-changed',()=>{
    if(api.operationsRequests?.worker && !api.operationsRequests.logisticsMember)by('auth38EmployeeTasksHost_logistics')?.querySelector('[data-operations-board]')?.remove();
    schedule();
  });
  for(const event of ['mosh:ui-ready','mosh:page-mounted','mosh:permissions-applied','mosh:refreshed','mosh:section-enter','mosh:r30-inbox-ready']){
    document.addEventListener(event,schedule);
  }
  small.addEventListener('change',schedule);
  window.MoshOperationsShell={changed,staffBoard};
  schedule();
})();
