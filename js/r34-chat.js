/* Task conversation: local staging -> explicit send -> server-owned audit/tombstones. */
(function(){'use strict';
const U=window.Mosh34,{E,B,$,$$,snapshot,guard}=U;const drafts=new Map(),permissions=new Map(),cancelRights=new Map();let session='';
const stateNow=()=>{try{return state;}catch(_){return{};}},task=id=>(stateNow().salesTasks||[]).find(t=>String(t.id)===String(id));
const key=id=>U.owner()+'|'+String(id),current=id=>{if(session!==U.owner()){drafts.clear();permissions.clear();cancelRights.clear();session=U.owner();}const k=key(id);if(!drafts.has(k))drafts.set(k,{text:'',link:'',linkOpen:false,files:[],busy:false,pending:null,error:'',status:''});return drafts.get(k);};
const frozen=t=>['cancelled','invoiced','archived_invoiced','archived_no_invoice'].includes(t?.status);
const canPost=t=>!!t&&!frozen(t)&&current(t.id).canPost===true;
const canAttach=t=>canPost(t)&&current(t.id).canAttach===true;
function webUrl(value){
 try{
  const url=new URL(value);
  return ['http:','https:'].includes(url.protocol)&&url.hostname?url.href:'';
 }catch{return '';}
}
function linkMarkup(message){
 const url=!message.deletedAt&&webUrl(message.url);
 return url?`<a data-chat34-url href="${E(url)}" target="_blank" rel="noopener noreferrer" dir="ltr">${E(message.url)}</a>`:E(message.url);
}
const label=(text,english)=>window.MoshLanguage?.markup(text,english)??E(text);
const attrs=(text,names,other=[])=>{const attrs={};for(const [name,source]of [...names.map(name=>[name,text]),...other]){const english=window.MoshLanguage?.translation(source);if(english&&english!==source)attrs[name]=[source,english];}return Object.keys(attrs).length?' data-mosh-language-attributes="'+E(JSON.stringify(attrs))+'"':'';};
const stampMarkup=value=>{const date=new Date(value);return Number.isFinite(date.getTime())?label(U.stamp(value,'ar-SY'),date.toLocaleString("en-GB",{dateStyle:"short",timeStyle:"short"})):E(U.stamp(value));};
const sizeMarkup=value=>{let n=Number(value)||0,i=0;while(n>=1024&&i<4){n/=1024;i++;}const size=new Intl.NumberFormat("en-GB",{maximumFractionDigits:1}).format(n)+" "+["bytes","KB","MB","GB","TB"][i];return label(U.size(value,'ar-SY'),size);};
const setUi=(node,text,english)=>{if(window.MoshLanguage)window.MoshLanguage.setText(node,text,english);else if(node)node.textContent=text;};
const fallbackLabel=(value,fallback)=>value?E(value):label(fallback);
const empty=text=>`<div class="r34-empty">${label(text)}</div>`;
const note=text=>`<div class="r34-note">${label(text)}</div>`;
const progressEnglish=value=>{
 const text=String(value??''), divider=text.lastIndexOf(' — '), prefix=divider<0?'':text.slice(0,divider+3);
 const suffix=divider<0?text:text.slice(divider+3), match=suffix.match(/^(.+?) ([0-9]+)٪$/);
 if(!match)return undefined;
 const translated=window.MoshLanguage?.translation(match[1]);
 return translated&&translated!==match[1]?prefix+translated+' '+match[2]+'%':undefined;
};
const button=(title,act,t,id='',primary=false)=>`<button type="button" class="r34-btn${primary?' primary':''}" data-chat34="${act}" data-task="${E(t)}" data-message="${E(id)}">${label(title)}</button>`;
const icons36={choose:'<path d="m8 12 6-6a3 3 0 0 1 4 4l-8 8a5 5 0 0 1-7-7l9-9"/>',voice:'<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8"/>',link:'<path d="M10 13a4 4 0 0 0 6 .5l4-4a4 4 0 0 0-5.7-5.7l-2 2M14 11a4 4 0 0 0-6-.5l-4 4a4 4 0 0 0 5.7 5.7l2-2"/>'};
function mediaControl36(title,action,id,english){
 const translation=english?' data-mosh-language-attributes="'+E(JSON.stringify({'aria-label':[title,english],title:[title,english]}))+'"':attrs(title,['aria-label','title']);
 return `<button type="button" class="r34-btn r36-chat-icon" data-chat34="${action}" data-task="${E(id)}" aria-label="${E(title)}" title="${E(title)}"${translation}><svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons36[action]}</svg></button>`;
}
function closeMenus36(focus=false){$$('.r36-message-options:not([hidden])').forEach(menu=>{menu.hidden=true;const b=menu.previousElementSibling;b?.setAttribute('aria-expanded','false');if(focus)b?.focus();});}
document.addEventListener('click',e=>{if(!e.target.closest?.('.r36-message-menu'))closeMenus36();},true);
window.addEventListener('keydown',e=>{const menu=$('.r36-message-options:not([hidden])');if(!menu)return;
 if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();closeMenus36(true);return;}
 if(e.key==='Tab'){closeMenus36();return;}
 if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){const bs=$$('button',menu).filter(x=>!x.disabled);if(!bs.length)return;const i=bs.indexOf(document.activeElement),n=e.key==='Home'?0:e.key==='End'?bs.length-1:(i+(e.key==='ArrowDown'?1:-1)+bs.length)%bs.length;e.preventDefault();e.stopImmediatePropagation();bs[n].focus();}
},true);
function canChange(t,m){if(!m.id||m.system||m.deletedAt||!canPost(t))return false;const p=permissions.get(key(t.id))?.find(x=>x.id===m.id);if(p)return !!p.canModify;return String(m.byId||'')===U.owner();}
function chatStamp36(value){return value&&Number.isFinite(new Date(value).getTime())?stampMarkup(value):label('وقت غير مسجل');}
function row(t,m){const media=m.kind==='media'||!!m.attachmentKey,link=m.kind==='link',deleted=!!m.deletedAt,mine=String(m.byId||'')===U.owner();
 const revisions=(m.revisions||[]).map(r=>`<div class="r34-old-message"><s>${E(r.text)}</s><small><span data-mosh-language-label="Edited by"><span data-mosh-arabic-source>عُدّل بواسطة</span></span> ${E(r.replacedBy)} · ${stampMarkup(r.replacedAt)}</small></div>`).join('');
 let content=media?`<span class="r34-file-label">${fallbackLabel(m.name,'مرفق')} ${m.size?'· '+sizeMarkup(m.size):''}</span>`:`<span class="r34-message-text">${link?linkMarkup(m):(!deleted&&!m.system&&!/^MR49\/(return|receive|start|pause|submit)\//.test(m.id||'')&&window.MoshLinkText?window.MoshLinkText.html(m.text||m.message||m.body||m.note||''):(window.MoshTaskUI?.conversationMarkup?.(m)??E(m.text||m.message||m.body||m.note||'')))}</span>`;
 if(deleted)content=`<s>${content}</s><small class="r34-change-meta">${label(media?'ملف محذوف':'رسالة محذوفة')} — ${fallbackLabel(m.deletedBy,'غير مسجل')} · ${stampMarkup(m.deletedAt)}${m.deletionReason?' · '+E(m.deletionReason):''}</small>`;
 else if(media)content+=`<div class="r34-actions">${t.id==='readonly'?fileButtons(m):viewButton(m)+button('تحميل الملف الأصلي','download',t.id,m.id)}</div>`;
 if(!deleted&&m.editedAt)content+=`<small class="r34-change-meta"><span data-mosh-language-label="Edited by"><span data-mosh-arabic-source>عُدّلت بواسطة</span></span> ${E(m.editedBy)} · ${stampMarkup(m.editedAt)}</small>`;
 const actions=canChange(t,m)?`<div class="r36-message-menu"><button type="button" class="r34-btn r36-message-more" data-chat34="more" data-task="${E(t.id)}" data-message="${E(m.id)}" aria-label="خيارات الرسالة" aria-haspopup="menu" aria-expanded="false" title="خيارات الرسالة"${attrs('خيارات الرسالة',['aria-label','title'])} data-mosh-language-attributes="{&quot;aria-label&quot;:[&quot;خيارات الرسالة&quot;,&quot;Message Options&quot;],&quot;title&quot;:[&quot;خيارات الرسالة&quot;,&quot;Message Options&quot;]}">⋯</button><div class="r36-message-options" role="menu" hidden>${!media&&!link?button('تعديل','edit',t.id,m.id):''}${button('حذف','delete',t.id,m.id)}</div></div>`:'';
 const sender=E(m.by||m.author||m.userName||m.sender||'—');
 const tracked=t.id!=='readonly'&&window.MoshChatReceipts?.tracked(m);
 const receipt=tracked&&mine?window.MoshChatReceipts.button():'';
 const meta=`<div class="r34-message-meta"><bdi>${sender}</bdi> · ${chatStamp36(m.time||m.at||m.createdAt)}${receipt}</div>`;
 return `<article class="task-chat-row ${mine?'mine':'other'} r34-message${deleted?' deleted':''}" data-message34="${E(m.id||'')}"${!mine&&m.byId&&!m.system&&!deleted?' data-incoming34':''}${tracked?` data-receipt-revision="${E(m.revision||0)}"`:''}><div class="task-chat-line"><div class="task-chat-bubble">${actions}${meta}${revisions}${content}</div></div></article>`;
}
function readOnlyHtml(messages){return '<div class="r34 r34-chat-readonly">'+(messages||[]).map(m=>row({id:'readonly',status:'cancelled'},m)).join('')+'</div>';}
function fileKey(m){return m.attachmentKey||m.key||m.fileKey||m.storageKey||'';}
function fileButton(m,view=false){return `<button type="button" class="r34-btn" data-file34-link="${E(fileKey(m))}" data-file34-name="${E(m.name||'مرفق')}" data-file34-view="${view?'1':'0'}">${label(view?'معاينة':'تحميل الملف الأصلي')}</button>`;}
function viewButton(m){return fileKey(m)&&!m.deletedAt?fileButton(m,true):'';}
function fileButtons(m){return fileKey(m)&&!m.deletedAt?viewButton(m)+fileButton(m):'';}
function attachmentHtml(m){return m.deletedAt?`<span class="r34-old-message"><s>${fallbackLabel(m.name,'مرفق')}</s><small>${label('ملف محذوف')} — ${fallbackLabel(m.deletedBy,'غير مسجل')} · ${stampMarkup(m.deletedAt)}</small></span>`:`<span>${fallbackLabel(m.name,'مرفق')} ${fileButtons(m)}</span>`;}
async function openStoredFile(b){
 const key=b.dataset.file34Link;
 if(b.dataset.file34View!=='1')return MoshPreview.download(key);
 const area=b.closest('.mw08-task-files,[data-chat34-task],.r34-chat-readonly,dialog');
 return MoshPreview.open(key,area?Array.from(area.querySelectorAll('[data-file34-view="1"]'),x=>x.dataset.file34Link):[]);
}
document.addEventListener('click',e=>{const b=e.target.closest?.('[data-file34-link]');if(!b)return;e.preventDefault();if(b.disabled)return;b.disabled=true;void openStoredFile(b).catch(err=>window.MoshUI19.toast(err.message,true)).finally(()=>{if(b.isConnected)b.disabled=false;});});
function staged(id){const d=current(id);return d.files.length?`<div class="r34-staged-title"><span data-mosh-language-label="Attachments ready. They will be sent when you select Send."><span data-mosh-arabic-source>مرفقات جاهزة — لن تُرسل قبل الضغط على «إرسال»</span></span></div>${d.files.map(f=>`<div class="r34-staged-file"><span>${E(f.name)} · ${sizeMarkup(f.size)}<small>${f.progress?label(f.progress,progressEnglish(f.progress)):label('جاهز للإرسال')}</small></span>${button('إزالة قبل الإرسال','remove',id,f.key)}</div>`).join('')}`:'';}
function feed(t,view){
 if(view==='events')return (t.history||[]).map(h=>`<article class="mw08-event"><small>${E(h.by||'')} · ${E(h.time||'')}</small>${window.MoshTaskUI?.historyMarkup?.(h.text)??E(h.text||'')}</article>`).join('')||empty('لا توجد نشاطات بعد.');
 return (t.workChat||[]).filter(m=>view!=='files'||m.kind==='media'||m.attachmentKey).map(m=>row(t,m)).join('')||empty(view==='files'?'لا توجد مرفقات في المحادثة.':'لا توجد رسائل بعد.');
}
function composer(t,d){
 const id=E(t.id);
 const media=canAttach(t)?`${mediaControl36('إرفاق ملفات','choose',t.id)}${mediaControl36('تسجيل صوت','voice',t.id)}<input id="taskChatAttachment_${id}" data-file34 type="file" multiple hidden>`:'';
 const link=d.linkOpen?`<div class="auth37-field"><label for="taskChatLink_${id}">${label('رابط للمحادثة','Conversation link')}</label><input id="taskChatLink_${id}" data-link34 type="url" dir="ltr" placeholder="https://" maxlength="2048" value="${E(d.link)}"></div>`:'';
 return `<div class="r34-staged" data-staged34>${staged(t.id)}</div>${link}<div class="task-chat-composer">
  <div class="task-chat-media-actions">${media}${mediaControl36('إرفاق رابط','link',t.id,'Attach link')}</div>
  <textarea class="task-chat-input" id="taskChatInput_${id}" data-text34 aria-label="رسالة للمهمة" placeholder="اكتب رسالة…" rows="2" data-mosh-language-attributes="{&quot;aria-label&quot;:[&quot;رسالة للمهمة&quot;,&quot;Task Message&quot;],&quot;placeholder&quot;:[&quot;اكتب رسالة…&quot;,&quot;Write a message…&quot;]}">${E(d.text)}</textarea>
  ${button(d.busy?'جارٍ الإرسال…':d.pending?'إعادة تأكيد نفس الإرسال':'إرسال','send',t.id,'',true)}
 </div>`;
}
function html(t,preserveView=false){
 const d=current(t.id);
 if(!preserveView)d.view='messages';
 const id=E(t.id),view=d.view||'messages';
 const viewLabel=view==='events'?'سجل العمل':view==='files'?'مرفقات المحادثة':'المحادثة';
 const controls=frozen(t)?note('مهمة مؤرشفة أو ملغاة؛ المحادثة للقراءة فقط.'):canPost(t)?composer(t,d):
  d.canPost===false?note('المحادثة في هذه النافذة للاطلاع فقط.'):
  d.error?'':`<p role="status">${label('جارٍ تحميل المحادثة…','Loading conversation…')}</p>`;
 return `<section class="task-running-chat r34-chat" data-chat34-task="${id}">
  <div class="mw08-chat-head"><h3>${label('المحادثة وبيان العمل','Conversation and Work Log')}</h3>
   <div class="mw08-chat-tabs" role="group" aria-label="عرض المحادثة" data-mosh-language-attributes="{&quot;aria-label&quot;:[&quot;عرض المحادثة&quot;,&quot;Conversation View&quot;]}">
    ${[['messages','المحادثة'],['files','المرفقات'],['events','سجل العمل']].map(([v,title])=>`<button type="button" class="r34-btn" data-chat34="view" data-task="${id}" data-view="${v}" aria-pressed="${view===v}">${label(title)}</button>`).join('')}
   </div>
  </div>
  <div class="r34-chat-toolbar">${button('تحديث','refresh',t.id)}${!frozen(t)&&cancelRights.get(key(t.id))?button('إلغاء المهمة','cancel-task',t.id):''}
   <button type="button" class="r34-btn mw08-latest" data-chat34="latest" aria-live="polite" data-task="${id}" hidden>${label('آخر الرسائل ↓','Latest Messages ↓')}</button>
  </div>
  <div class="mw08-feed-area">
   <div class="task-running-thread" id="taskChatThread_${id}" tabindex="0" aria-label="${viewLabel}"${attrs(viewLabel,['aria-label'])}>${view==='events'&&t._workDelegated?'<div data-delegated-work-log></div>':''}${feed(t,view)}</div>
  </div>
  ${controls}
  <div class="r34-progress" data-progress34 role="status" aria-live="polite">${label(d.status,progressEnglish(d.status))}</div>
  <div class="r34-error" data-chat34-error role="alert">${label(d.error)}</div>
 </section>`;
}
function root(id){const matches=$$('[data-chat34-task]').filter(e=>e.dataset.chat34Task===String(id));return matches.find(e=>e.getClientRects().length)||matches[0];}
// Each open conversation owns its reading position. A hidden tab has zero
// dimensions, so only a visible thread can change that position.
const feeds=new Map();
function newPosition(){
 return {bottom:true,top:0,anchor:'',offset:0,tail:null,pending:new Set()};
}
function updateJump(f){
 const {thread,button,position:p}=f;
 if(!button)return;
 button.hidden=!f.messages||p.bottom;
 if(button.hidden)return;
 const limit=thread.getBoundingClientRect().bottom;
 for(const id of p.pending){
  const row=f.byId.get(id);
  if(!row?.hasAttribute('data-incoming34')||row.getBoundingClientRect().bottom<=limit+1)p.pending.delete(id);
 }
 const count=p.pending.size;
 if(f.count===count)return;
 f.count=count;
 setUi(button,count?'رسائل واردة ('+count+') ↓':'آخر الرسائل ↓',
              count?'New messages ('+count+') ↓':'Latest Messages ↓');
}
function remember(f){
 const {thread,rows,position:p}=f;
 if(!thread.clientHeight)return;
 p.top=thread.scrollTop;
 p.bottom=thread.scrollHeight-thread.clientHeight-p.top<=4;
 p.anchor='';
 if(p.bottom)p.pending.clear();
 else{
  // Find the first visible message without walking a long history on every scroll.
  const top=thread.getBoundingClientRect().top;
  let lo=0,hi=rows.length;
  while(lo<hi){
   const mid=(lo+hi)>>1;
   if(rows[mid].getBoundingClientRect().bottom<=top)lo=mid+1;
   else hi=mid;
  }
  const row=rows[lo];
  if(row){p.anchor=row.dataset.message34;p.offset=row.getBoundingClientRect().top-top;}
 }
 updateJump(f);
}
function layout(r,latest=false){
 const f=feeds.get(r);
 if(!f||!r.isConnected)return;
 const {thread,position:p,byId}=f;
 if(latest)p.bottom=true;
 if(!thread.clientHeight)return;
 const row=p.anchor&&byId.get(p.anchor);
 // Anchor by message rather than pixels when a divider or a file changes height.
 const target=p.bottom?thread.scrollHeight:row
  ?thread.scrollTop+row.getBoundingClientRect().top-thread.getBoundingClientRect().top-p.offset
  :p.top;
 thread.scrollTop=target;
 remember(f);
}
function releaseFeed(r){
 const f=feeds.get(r);
 if(!f)return;
 f.resize?.disconnect();
 f.thread.removeEventListener('scroll',f.onScroll);
 feeds.delete(r);
}
function bindFeed(r,reading=newPosition()){
 if(!r||feeds.has(r))return;
 const log=$('[data-delegated-work-log]',r);
 if(log)void window.MoshTaskWorkspace08?.showWorkActions(task(r.dataset.chat34Task),log);
 const thread=$('.task-running-thread',r);
 if(!thread)return;
 const messages=!!$('[data-view="messages"][aria-pressed="true"]',r);
 const rows=Array.from($$('[data-message34]',thread));
 const byId=new Map(rows.map(row=>[row.dataset.message34,row]));
 const f={thread,rows,byId,messages,reading,position:messages?reading:newPosition(),
  button:$('[data-chat34="latest"]',r),owner:U.owner(),count:0};
 feeds.set(r,f);
 if(messages){
  // Only count arrivals since this view was opened, never the existing history.
  const tail=reading.tail&&byId.get(reading.tail);
  if(!reading.bottom&&tail){
   for(const row of rows.slice(rows.indexOf(tail)+1)){
    if(row.dataset.message34&&row.hasAttribute('data-incoming34'))reading.pending.add(row.dataset.message34);
   }
  }
  reading.tail=rows[rows.length-1]?.dataset.message34||null;
 }
 f.onScroll=()=>remember(f);
 thread.addEventListener('scroll',f.onScroll,{passive:true});
 if(typeof ResizeObserver!=='undefined'){
  f.resize=new ResizeObserver(()=>layout(r));
  f.resize.observe(thread);
  for(const row of rows)f.resize.observe(row);
 }
 layout(r);
}
function repaint(id,latest=false){
 const t=task(id),r=root(id);
 if(!t||!r)return;
 const old=feeds.get(r),d=current(id);
 const focus=r.contains(document.activeElement)?document.activeElement:null;
 const reading=old?.owner===U.owner()?old.reading:newPosition();
 if(latest){d.view='messages';reading.bottom=true;}
 const template=document.createElement('template');
 template.innerHTML=html(t,true);
 const next=template.content.firstElementChild;
 releaseFeed(r);
 r.replaceWith(next);
 bindFeed(next,reading);
 U.busy(next,d.busy);
 if(d.pending)$$('[data-text34],[data-link34],[data-chat34="link"],[data-chat34="remove"],[data-chat34="choose"],[data-chat34="voice"]',next).forEach(x=>x.disabled=true);
 const selector=latest?'[data-text34]':['[data-text34]','[data-link34]','.task-running-thread'].find(s=>focus?.matches(s));
 const field=selector&&$(selector,next);
 if(field){
  field.focus({preventScroll:true});
  if(!latest&&focus.selectionStart!=null){
   field.setSelectionRange(focus.selectionStart,focus.selectionEnd,focus.selectionDirection);
   field.scrollTop=focus.scrollTop;
  }
 }
}
// A background task sync can bring new messages without a chat refresh.
// Append only a matching continuation. Leave the live composer, staged files,
// selection and any in-progress voice recording alone.
function showArrivals(){
 for(const [r,f] of feeds){
  if(!r.isConnected||!f.messages||!f.owner||f.owner!==U.owner())continue;
  const t=task(r.dataset.chat34Task),messages=t?.workChat,start=f.rows.length;
  if(!Array.isArray(messages)||messages.length<=start||frozen(t))continue;
  if(start&&String(messages[start-1]?.id||'')!==f.reading.tail)continue;
  const added=messages.slice(start);
  if(added.some(m=>!m.id||f.byId.has(String(m.id))))continue;
  if(!start)f.thread.querySelector('.r34-empty')?.remove();
  const fragment=document.createElement('template');
  fragment.innerHTML=added.map(m=>row(t,m)).join('');
  const rows=Array.from(fragment.content.children);
  f.thread.append(fragment.content);
  for(const node of rows){
   const id=node.dataset.message34;
   f.rows.push(node);
   f.byId.set(id,node);
   if(!f.reading.bottom&&node.hasAttribute('data-incoming34'))f.reading.pending.add(id);
   f.reading.tail=id;
   f.resize?.observe(node);
  }
  layout(r);
  window.MoshChatReceipts?.bind(r,t,rows);
 }
}
for(const event of ['mosh:tasks-refreshed','mosh:refreshed'])document.addEventListener(event,showArrivals);

function progress(id){const r=root(id);if(!r)return;const d=current(id);const p=$('[data-progress34]',r);if(p)setUi(p,d.status,progressEnglish(d.status));const s=$('[data-staged34]',r);if(s)s.innerHTML=staged(id);$$('[data-chat34="remove"]',r).forEach(x=>x.disabled=d.busy||!!d.pending);const e=$('[data-chat34-error]',r);if(e)setUi(e,d.error);}
async function stage(id,list){const t=task(id);if(!canAttach(t))throw new Error('المهمة غير متاحة للإرفاق.');const d=current(id);if(d.busy||d.pending){d.error='أكمل أو أكد الإرسال الجاري قبل تغيير المرفقات.';progress(id);return;}
 for(const f of Array.from(list||[])){const issue=typeof validateTaskAttachmentFile==='function'?validateTaskAttachmentFile({name:f.name||'recording.webm',size:f.size}):'';if(issue){d.error=issue;continue;}if(!(f instanceof Blob)||f.size===0){d.error='لا يمكن إرفاق ملف فارغ.';continue;}d.files.push({key:'taskchat/'+U.uid(),name:f.name||'recording.webm',size:f.size,type:f.type||'application/octet-stream',blob:f,kind:'task-chat',uploaded:false});}progress(id);return d.files.length;
}
async function refresh(id){const s=snapshot(),r=root(id);try{const out=await U.request('/r34/chat?taskId='+encodeURIComponent(id),{},s);if(!out?.task)return;const draft=current(id);draft.canPost=out.canPost;draft.canAttach=out.canAttach;permissions.set(key(id),out.messagePermissions||[]);cancelRights.set(key(id),!!out.canCancel);U.accept('tasks',out.task,s);if(root(id))repaint(id);const btn=root(id)?.querySelector('[data-chat34="cancel-task"]');if(btn)btn.hidden=!out.canCancel;}catch(e){if(r?.isConnected){current(id).error=e.message;progress(id);}}}
async function send(id){
 const d=current(id),t=task(id);
 if(d.busy||!canPost(t))return;
 const s=snapshot(),chat=root(id);
 if(!d.pending){
  d.text=chat?.querySelector('[data-text34]')?.value??d.text;
  d.link=chat?.querySelector('[data-link34]')?.value??d.link;
 }
 const text=d.text.trim(),link=d.link.trim(),url=link&&webUrl(link);
 if(!text&&!link&&!d.files.length)return;
 if(link&&(!url||url.length>2048)){
  d.error='أدخل رابطاً صالحاً يبدأ بـ HTTP أو HTTPS.';progress(id);return;
 }
 if(d.files.length&&!canAttach(t)){
  d.error='لا تملك صلاحية إرفاق الملفات.';progress(id);return;
 }
 d.busy=true;d.error='';d.status='جارٍ تجهيز الإرسال…';repaint(id);
 try{await window.MoshApi.flush?.();guard(s);
 for(const file of d.files){if(file.uploaded)continue;file.onProgress=p=>{guard(s);file.progress=({hashing:'فحص الملف',uploading:'رفع الملف',verifying:'التحقق من اكتماله',stored:'مرفق مكتمل بانتظار إرسال الرسالة',rate_limit:'انتظار السماح من الخادم؛ سيُستكمل الرفع تلقائياً'}[p.phase]||p.phase)+' '+p.percent+'٪';d.status=file.name+' — '+file.progress;progress(id);};await window.MoshUpload31.upload(file);guard(s);file.uploaded=true;}
 d.status='جارٍ حفظ الرسالة وربط المرفقات…';progress(id);
 const out=await U.commit(d,'/r34/chat/send',{taskId:String(id),text,files:d.files.map(f=>f.key),...(url?{links:[url]}:{})},'POST',s);U.accept('tasks',out,s);
 d.text='';d.link='';d.linkOpen=false;d.files=[];d.error='';d.status='تم الإرسال والحفظ.';
 }catch(e){try{guard(s);d.error=e.message||'تعذر الإرسال؛ الملفات المختارة محفوظة هنا لإعادة المحاولة.';d.status=d.pending?'قد يكون الخادم استلم الرسالة؛ اضغط إعادة التأكيد بنفس الطلب لمنع التكرار.':'لم تُرسل الرسالة؛ أعد المحاولة.';}catch(_){} }
 finally{d.busy=false;try{guard(s);repaint(id,!d.error);root(id)?.querySelector('[data-text34]')?.focus({preventScroll:true});if(!d.error)await refresh(id);}catch(_){}}
}
async function modify(id,mid,action){const t=task(id),m=t?.workChat?.find(m=>m.id===mid);if(!m||!canChange(t,m))return;const edit=action==='edit';const body=note(edit?'يبقى النص السابق مشطوباً، مع النص المصحح واسم المعدّل.':'يبقى النص أو اسم المرفق مشطوباً في نفس موضعه. لا حذف نهائي للسجل.')+(edit?U.area((window.MoshLanguage?window.MoshLanguage.uiCaption('النص المصحح',"Corrected Message"):('النص المصحح')),'text',m.text||'','required maxlength="20000"'):U.area((window.MoshLanguage?window.MoshLanguage.uiCaption('سبب الحذف (اختياري)',"Reason for Deletion (Optional)"):('سبب الحذف (اختياري)')),'reason','','maxlength="2000"'));
 const dialogTitle=edit?'تعديل رسالة':'حذف مع إبقاء الأثر';const confirmLabel=edit?'حفظ التصحيح':'تأكيد الحذف الموثّق';
 const dialog=U.form('r34ChatChange',(window.MoshLanguage?window.MoshLanguage.uiCaption(dialogTitle):(dialogTitle)),body,async(fd,f,h,s)=>{
  const payload={taskId:String(id),messageId:mid,action,messageVersion:m.editedAt||'',messageRevision:m.revision||0,...(edit?{text:fd.get('text')}:{reason:fd.get('reason')})};
  const out=await U.commit(h,'/r34/chat/change',payload,'POST',s);U.accept('tasks',out,s);return out;
 },()=>refresh(id),(window.MoshLanguage?window.MoshLanguage.uiCaption(confirmLabel):(confirmLabel)));
 setUi($('h2',dialog),dialogTitle);setUi($('button[type="submit"]',dialog),confirmLabel);
 const area=$('textarea',dialog),caption=area?.parentElement?.firstChild;
 if(caption?.nodeType===Node.TEXT_NODE){const source=edit?'النص المصحح':'سبب الحذف (اختياري)';if(window.MoshLanguage)caption.replaceWith(window.MoshLanguage.label(source));}
 setUi($('[data-r34="close"]',dialog),'إلغاء');
 if(window.MoshLanguage)window.MoshLanguage.setAttribute($('.r19-dialog-close',dialog),'aria-label','إغلاق');
}
async function download(id,mid){const m=task(id)?.workChat?.find(m=>m.id===mid);if(!m||m.deletedAt)return;try{await MoshPreview.download(fileKey(m));
 }catch(e){current(id).error=e.message;progress(id);}}
window.taskRunningChatHtml=html;window.sendTaskChatMessage=send;window.MoshChat34={stage,send,refresh,layout,html,readOnlyHtml,attachmentHtml,inspect:id=>({files:current(id).files.length,busy:current(id).busy,pending:!!current(id).pending})};
document.addEventListener('input',e=>{
 const r=e.target.closest?.('[data-chat34-task]');
 if(!r||!e.target.matches('[data-text34],[data-link34]'))return;
 const id=r.dataset.chat34Task,d=current(id);
 if(d.busy||d.pending)return;
 if(e.target.matches('[data-link34]'))d.link=e.target.value;
 else d.text=e.target.value;
 if(d.error){d.error='';d.status='';progress(id);}
});
document.addEventListener('change',e=>{const r=e.target.closest?.('[data-chat34-task]');if(r&&e.target.matches('[data-file34]')){const id=r.dataset.chat34Task;void stage(id,e.target.files).catch(error=>{current(id).error=error.message;progress(id);});e.target.value='';}});
document.addEventListener('click',async e=>{const b=e.target.closest?.('[data-chat34]');if(!b)return;const id=b.dataset.task,act=b.dataset.chat34,mid=b.dataset.message;e.preventDefault();
 if(act==='link'){
  const draft=current(id);
  if(!canPost(task(id))||draft.busy||draft.pending)return;
  draft.linkOpen=true;
  repaint(id);
  root(id)?.querySelector('[data-link34]')?.focus();
  return;
 }
 if((act==='choose'||act==='voice')&&!canAttach(task(id)))return;
 try{if(act==='view'){current(id).view=b.dataset.view;repaint(id);return;}if(act==='latest'){layout(b.closest('[data-chat34-task]'),true);return;}if(act==='more'){const menu=b.nextElementSibling,opening=menu.hidden;closeMenus36();if(opening){menu.hidden=false;const feed=b.closest('.task-running-thread');menu.classList.toggle('mw08-menu-up',!!feed&&menu.getBoundingClientRect().bottom>feed.getBoundingClientRect().bottom);b.setAttribute('aria-expanded','true');menu.querySelector('button')?.focus({preventScroll:true});}return;}if(act==='edit'||act==='delete')closeMenus36();if(act==='send')await send(id);else if(act==='choose')document.getElementById('taskChatAttachment_'+id)?.click();else if(act==='remove'){const d=current(id);if(d.busy||d.pending)return;d.files=d.files.filter(f=>f.key!==mid);progress(id);}else if(act==='refresh')await refresh(id);else if(act==='voice')await window.toggleTaskChatVoice?.(id);else if(act==='edit'||act==='delete')await modify(id,mid,act);else if(act==='download')await download(id,mid);else if(act==='cancel-task')window.MoshGovernance34?.requestCancel(id);}catch(err){current(id).error=err.message;progress(id);}
});
let scheduled=false;const hydrated=new WeakSet();
function mount(){
 scheduled=false;
 window.MoshChatReceipts?.prune();
 for(const r of feeds.keys())if(!r.isConnected){releaseFeed(r);hydrated.delete(r);}
 $$('[data-chat34-task]').forEach(r=>{
  if(hydrated.has(r))return;
  bindFeed(r);
  hydrated.add(r);
  window.MoshChatReceipts?.bind(r,task(r.dataset.chat34Task));
  U.busy(r,current(r.dataset.chat34Task).busy);
  // Explicit refresh rechecks permissions. Never fetch again on every render.
  if(!permissions.has(key(r.dataset.chat34Task))){
   permissions.set(key(r.dataset.chat34Task),[]);
   void refresh(r.dataset.chat34Task);
  }
 });
}
new MutationObserver(()=>{if(!scheduled){scheduled=true;requestAnimationFrame(mount);}}).observe(document.body,{childList:true,subtree:true});
for(const event of ['mosh:logout-complete','mosh:session-expired'])document.addEventListener(event,()=>{for(const r of feeds.keys())releaseFeed(r);drafts.clear();permissions.clear();cancelRights.clear();session='';});
window.addEventListener('beforeunload',e=>{if([...drafts.values()].some(d=>d.busy||d.text.trim()||d.link.trim()||d.files.length)){e.preventDefault();e.returnValue='';}});
})();
