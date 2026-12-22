/* Inline archive shared by the general archive and archived package records. */
(function(){
'use strict';
const U=window.Mosh34,{E,$,$$}=U, pageSize=10;
const views=new WeakMap();
const label=(ar,en)=>window.MoshLanguage?.markup(ar,en)??E(ar);
const normalize=value=>String(value??'').toLowerCase().replace(/[٠-٩]/g,d=>d.charCodeAt(0)-1632)
 .replace(/[\u064B-\u065F\u0640]/g,'').replace(/[إأآ]/g,'ا').trim();
const number=t=>t.taskNo||t.number||'';
const by=t=>t.cancellation?.executedBy||t.archivedBy||'';
const when=t=>t.cancellation?.at||t.archivedAt;
const date=t=>when(t)?U.stamp(when(t)):'';
const dept=t=>t.sharedDepartment||t.department||'';
const customer=t=>t.customer||t.customerName||'';
const record=text=>`<bdi data-mosh-record>${E(text||'—')}</bdi>`;
const button=(action,body,id='',attrs='')=>`<button type="button" class="r35-ui-navigation" data-r34="cancelled-${action}" data-id="${E(id)}" ${attrs}>${body}</button>`;

// A name or cancellation time is never a relationship. Only link rows in this response.
function groupTasks(tasks){
 const nodes=new Map();
 for(const task of tasks){
  const id=String(task.id);
  const search=normalize([number(task),task.title,customer(task),dept(task),task.cancellation?.reason,by(task)].join(' '));
  nodes.set(id,{id,task,search,children:[]});
 }
 const roots=[];
 for(const node of nodes.values()){
  const t=node.task;
  const parent=nodes.get(String(t.parentTaskId||t.cancellation?.cascadeRootId||''));
  let ancestor=parent;
  while(ancestor&&ancestor!==node)ancestor=ancestor.parent;
  if(parent&&!ancestor){
   node.parent=parent;
   parent.children.push(node);
  }else roots.push(node);
 }
 return {nodes,roots};
}

function matchingGroups(roots,query){
 const words=normalize(query).split(/\s+/).filter(Boolean);
 const result=[];
 for(const root of roots){
  const descendants=[],matches=new Set(),pending=[root];
  while(pending.length){
   const node=pending.pop();
   if(node!==root)descendants.push(node);
   for(let i=node.children.length-1;i>=0;--i)pending.push(node.children[i]);
   if(words.every(w=>node.search.includes(w)))matches.add(node);
  }
  if(!matches.size)continue;
  const showMatches=words.length&&(!matches.has(root)||matches.size>1);
  const visible=new Set(matches);
  if(showMatches)for(const match of matches){
   for(let parent=match.parent;parent&&!visible.has(parent);parent=parent.parent)visible.add(parent);
  }
  result.push({root,descendants,visible,showMatches,count:matches.size});
 }
 return result;
}

function render(host,{packageId='',onBack},restore){
 const session=U.snapshot();
 const panel=document.createElement('section');
 panel.id=$('#r34Cancelled')?'r34CancelledPackage':'r34Cancelled';
 panel.dataset.cancelledArchive='';
 panel.className='r34-archive';
 host.replaceChildren(panel);
 let revision=0, page=1, query='', selection='', canRestore=false;
 let tree=groupTasks([]);
 const expanded=new Map();
 const current=()=>panel.isConnected&&session.owner===U.owner();
 const packageBack=onBack?button('package-back',label('العودة للباقة','Back to package')):'';
 const canRestoreNode=node=>canRestore&&!node.parent&&node.task.canRestore!==false&&!node.task.cancellation?.packageId;
 const restoreAction=(node,explain=false)=>{
  if(canRestoreNode(node))return button('restore',label('استرجاع','Restore'),node.id);
  if(explain&&canRestore&&node.parent&&!node.task.cancellation?.packageId)
   return `<small>${label('استرجع المهمة الأم أولاً','Restore the parent first')}</small>`;
  return '';
 };

 function row(node,branch=''){
  const t=node.task;
  const parent=node.parent?.task;
  return `<li class="ca-row${parent?' ca-child':''}">
   <div class="ca-name">
    ${parent?`<small>${label('فرعية من','Subtask of')} ${record(number(parent)||parent.title)}</small>`:''}
    <strong>${MoshTaskUI.titleHtml(t)}</strong>
    <div class="ca-meta">${[dept(t),customer(t)].filter(Boolean).map(record).join(' · ')}</div>
    ${branch}
   </div>
   <div class="ca-reason"><span class="ca-field">${label('سبب الإلغاء','Cancellation reason')}</span>${record(t.cancellation?.reason)}</div>
   <div class="ca-who"><span class="ca-field">${label('ألغى المهمة','Canceled by')}</span>${record(by(t))}<small>${record(date(t))}</small></div>
   <div class="ca-actions">${button('details',label('التفاصيل','Details'),node.id)}${restoreAction(node)}</div>
  </li>`;
 }

 function groupRows({root,descendants,visible,showMatches}){
  if(!descendants.length)return row(root);
  const open=expanded.get(root.id)??!!showMatches;
  const subset=showMatches&&!expanded.has(root.id)?descendants.filter(child=>visible.has(child)):descendants;
  const count=open&&subset.length<descendants.length?subset.length+' / '+descendants.length:descendants.length;
  const toggle=button('children',`<span aria-hidden="true">${open?'−':'+'}</span> ${label('المهام الفرعية','Subtasks')} (<bdi dir="ltr">${count}</bdi>)`,
   root.id,`aria-expanded="${open}"`);
  return row(root,toggle)+(open?subset.map(child=>row(child)).join(''):'');
 }

 function list(){
  const groups=matchingGroups(tree.roots,query);
  const pages=Math.max(1,Math.ceil(groups.length/pageSize));
  page=Math.min(pages,Math.max(1,page));
  const results=$('.ca-results',panel);
  $('.ca-count',panel).textContent=String(groups.reduce((sum,g)=>sum+g.count,0));
  const pager=pages===1?'':`<div class="ca-pages">
   ${button('prev',label('السابق','Previous'),'',page===1?'disabled':'')}
   <bdi dir="ltr">${page} / ${pages}</bdi>
   ${button('next',label('التالي','Next'),'',page===pages?'disabled':'')}
  </div>`;
  results.innerHTML=groups.length?`<div class="ca-head">
   <span>${label('المهمة والقسم','Task and department')}</span><span>${label('سبب الإلغاء','Cancellation reason')}</span>
   <span>${label('ألغى المهمة','Canceled by')}</span><span>${label('الإجراءات','Actions')}</span>
  </div><ul>${groups.slice((page-1)*pageSize,page*pageSize).map(groupRows).join('')}</ul>${pager}`:
  `<p class="ca-empty">${tree.nodes.size?label('لا توجد مهام تطابق البحث.','No matching tasks.'):label('لا توجد مهام ملغية.','No canceled tasks.')}</p>`;
 }
 function showList(focusId){
  selection='';
  panel.innerHTML=`<div class="ca-toolbar">
   ${packageBack}
   <h3>${packageId?label('مهام الباقة المؤرشفة','Archived package tasks'):label('مهمات ملغية','Canceled tasks')}
   <span class="ca-count" aria-live="polite"></span></h3>
   <input type="search" id="${panel.id}Search" autocomplete="off" value="${E(query)}">
  </div><div class="ca-results"></div>`;
  const search=$('input',panel),ar='ابحث برقم المهمة أو اسمها أو العميل أو القسم',en='Search by task number, name, client or department';
  for(const name of ['placeholder','aria-label']){
   if(window.MoshLanguage)window.MoshLanguage.setAttribute(search,name,ar,en);
   else search.setAttribute(name,ar);
  }
  search.addEventListener('input',()=>{query=search.value;page=1;expanded.clear();list();});
  list();
  if(focusId)focusAction('details',focusId);
 }
 function focusAction(action,id){
  const control=$$('[data-r34="cancelled-'+action+'"]',panel).find(b=>b.dataset.id===id);
  (control||$('input',panel))?.focus();
 }
 function detail(node,focus=true){
  selection=node.id;
  const t=node.task, files=t.attachments||[], messages=t.workChat||[], history=t.history||[];
  panel.innerHTML=`<section class="ca-detail" id="${panel.id}Detail">
   <div class="ca-toolbar">${button('back',label('عودة للقائمة','Back to list'))}
    <h3>${MoshTaskUI.titleHtml(t)}</h3><div class="ca-actions">${restoreAction(node,true)}</div></div>
   <div class="ca-meta">${[dept(t),customer(t),t.assignee].filter(Boolean).map(record).join(' · ')}</div>
   <h4>${label('سبب الإلغاء','Cancellation reason')}</h4>
   <div class="ca-full-reason" data-mosh-record>${E(t.cancellation?.reason||'—')}</div>
   <small>${label('ألغى المهمة','Canceled by')} ${record(by(t))} · ${record(date(t))}</small>
   <h4>${label('المرفقات','Attachments')} (${files.length})</h4>
   ${files.map(file=>`<div class="ca-entry">${window.MoshChat34.attachmentHtml(file)}</div>`).join('')}
   <h4>${label('المحادثة','Conversation')} (${messages.length})</h4>
   ${messages.length?window.MoshChat34.readOnlyHtml(messages):''}
   <h4>${label('سجل المهمة','Task history')}</h4>
   ${history.map(h=>`<div class="ca-entry">${record(h.text||h.action)}
    <small>${record(h.by||h.actorName)} · ${record(U.stamp(h.at||h.time||h.createdAt))}</small></div>`).join('')}
  </section>`;
  if(focus)$('[data-r34=cancelled-back]',panel).focus();
 }

 async function load(){
  const ticket=++revision;
  panel.setAttribute('aria-busy','true');
  panel.innerHTML=packageBack+'<p class="ca-empty">'+label('جارٍ التحميل…','Loading…')+'</p>';
  try{
   const data=await U.request('/r34/cancelled-tasks',{cache:'no-store'},session);
   if(!current()||ticket!==revision)return;
   tree=groupTasks((data.items||[]).filter(t=>!packageId||String(t.cancellation?.packageId)===String(packageId)));
   canRestore=data.canRestore===true&&!packageId;
   if(selection&&tree.nodes.has(selection))detail(tree.nodes.get(selection),false);
   else showList();
  }catch(error){
   if(!current()||ticket!==revision)return;
   panel.innerHTML=packageBack+`<p role="alert" class="r34-error">${E(error.message||String(error))}</p>`+
    button('retry',label('إعادة المحاولة','Try again'));
  }finally{
   if(ticket===revision)panel.removeAttribute('aria-busy');
  }
 }

 panel.addEventListener('click',event=>{
  const control=event.target.closest('[data-r34^="cancelled-"]');
  if(!control||!current())return;
  const {r34:action,id}=control.dataset,node=tree.nodes.get(id);
  switch(action){
   case 'cancelled-package-back':return onBack?.();
   case 'cancelled-retry':return void load();
   case 'cancelled-children':
    expanded.set(id,control.getAttribute('aria-expanded')!=='true');
    list();
    return focusAction('children',id);
   case 'cancelled-details':if(node)detail(node);break;
   case 'cancelled-back':return showList(selection);
   case 'cancelled-restore':
    if(node&&canRestoreNode(node))restore(node.task,()=>{
     if(current()){selection='';return load();}
    });
    break;
   case 'cancelled-next':
   case 'cancelled-prev':
    page+=action==='cancelled-next'?1:-1;
    list();
    $('.ca-toolbar',panel).scrollIntoView({block:'nearest'});
    break;
  }
 });
 views.set(panel,load);
 return load();
}
function refresh(host){
 return views.get($('[data-cancelled-archive]',host))?.();
}
window.MoshCancelledArchive={render,refresh};
})();
