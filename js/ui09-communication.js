/* Private, server-backed employee email and chat. No message content in localStorage. */
(()=>{'use strict';
const $=(s,r=document)=>r.querySelector(s),all=(s,r=document)=>[...r.querySelectorAll(s)],ui=()=>window.MoshUI19,api=()=>window.MoshApi,E=v=>ui().esc(v),owner=()=>String(api()?.user?.id||''),enc=encodeURIComponent;
const labels={inbox:'الوارد',sent:'المرسل',starred:'المميزة',drafts:'المسودات',archive:'الأرشيف',trash:'المحذوفات'};
const showLabel=source=>window.MoshLanguage?.markup(source)??E(source);
const folderCaption=s=>{const name=folderName(s);return Object.hasOwn(labels,s.folder)||!s.folders.some(f=>String(f.id)===s.folder)?window.MoshLanguage?.uiCaption(name)??name:name;};
const stamp=v=>{const d=new Date(v);return isNaN(d)?'':d.toLocaleString(window.MoshLanguage?.locale('ar-SY')??'ar-SY',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});};
let current=null,generation=0,pollBusy=false;
const request=(path,options)=>api().request('/communication'+path,options);
function alive(s){return current===s&&owner()===s.owner&&s.dialog.open;}
function error(d,e){const box=$('[data-c09-error]',d);if(box){const text=e.message||String(e);if(window.MoshLanguage)window.MoshLanguage.setText(box,text);else box.textContent=text;box.hidden=false;}else ui().toast(e.message);window.MoshValidation09?.server(e,d);}
function clearError(d){const b=$('[data-c09-error]',d);if(b){b.textContent='';b.hidden=true;}}
function button(text,action,extra='',translated){if(!['folder','move','person','download'].includes(action))text=window.MoshLanguage?.markup(text,translated)??text;return `<button type="button" class="btn r35-ui-navigation" data-c09="${action}" ${extra}>${text}</button>`;}
function empty(text,translated){return `<p class="c09-empty">${translated?(window.MoshLanguage?.markup(text,translated)??E(text)):E(text)}</p>`;}
function filesHtml(files=[]){
 return files.map(f=>{
  const number=window.MoshAttachmentTray.ordinal(files,f);
  const action=MoshPreview.actions(f,'c09-btn',!number);
  return number?'<div class="ca-received"><bdi>'+E(f.name)+'</bdi><small dir="ltr">'+number+'</small>'+action+'</div>':action;
 }).join('');
}
// Bind every pending upload/send to the account and communication session that began it.
function communicationOwner(holder){const identity=owner();if(!identity||(holder.owner!==undefined&&holder.owner!==identity)||(holder.generation!==undefined&&holder.generation!==generation))throw new Error('تغيّر الحساب أو انتهت الجلسة. أعد فتح نافذة التواصل.');holder.owner=identity;holder.generation=generation;}
async function communicationRequest(holder,path,options){communicationOwner(holder);const result=await request(path,options);communicationOwner(holder);return result;}
async function upload(input,holder){
 communicationOwner(holder);
 const files=Array.from(input?.files||[]),keys=[...(holder.existing||[])];
 if(files.length+keys.length>20)throw new Error('الحد الأقصى 20 مرفقاً.');
 // A retry owns the same selection and key, never another file's metadata.
 const entries=input?.entries||holder.uploads;
 for(const f of files){
  communicationOwner(holder);
  if(!f.size||f.size>25*1024*1024)throw new Error('اختر ملفات غير فارغة، حتى 25 ميغابايت للملف.');
  let entry=entries.get(f);
  if(!entry){
   entry={key:'COMM-'+crypto.randomUUID(),done:false};
   entries.set(f,entry);
  }
  if(!entry.done){
   const onProgress=p=>{communicationOwner(holder);input.progress?.(f,p);};
   try{
    const key=await api().upload({key:entry.key,name:f.name,kind:'communication',blob:f,onProgress});
    communicationOwner(holder);
    if(key!==entry.key)throw new Error('لم يؤكد الخادم اكتمال المرفق.');
    entry.done=true;
    onProgress({phase:'stored',percent:100});
   }catch(e){
    communicationOwner(holder);
    // A matching filename/size on HTTP 409 is not proof of a successful upload.
    const en=typeof document!=='undefined'&&document.documentElement.lang.startsWith('en');
    const reason=e.message||(en?'Upload failed':'فشل رفع الملف.');
    onProgress({phase:'failed',reason});
    throw Object.assign(new Error(en?'Retry or remove the failed file before sending.':'أعد رفع الملف المتعذّر أو أزله قبل الإرسال.'),{attachmentFailed:true});
   }
  }
  keys.push(entry.key);
 }
 communicationOwner(holder);
 return keys;
}
async function send(holder,payload,path='/messages'){communicationOwner(holder);const signature=JSON.stringify(payload);if(holder.pending&&holder.pending.signature!==signature)throw new Error('أعد الإرسال بنفس المحتوى للتحقق من المحاولة السابقة أولاً.');if(!holder.pending)holder.pending={signature,requestId:crypto.randomUUID()};try{const r=await communicationRequest(holder,path,{method:'POST',body:{...payload,requestId:holder.pending.requestId}});holder.pending=null;return r;}catch(e){if(e.status&&e.status<500&&![408,429].includes(e.status))holder.pending=null;throw e;}}
function busy(d,on){d.setAttribute('aria-busy',String(on));all('button,input,select,textarea',d).forEach(x=>{if(on){x._c09Disabled=x.disabled;x.disabled=true;}else if('_c09Disabled'in x){x.disabled=x._c09Disabled;delete x._c09Disabled;}});}
function guard(s,fn){if(s.dialog.getAttribute('aria-busy')==='true')return;ui().guard(s.dialog,()=>{s.dialog._r19TrackDirty=true;fn();});}
async function open(kind='mail',oversight=false){if(current?.dialog.open){const previous=current;if(previous.kind===kind&&previous.oversight===oversight)return;guard(previous,()=>{if(current===previous)renderView(kind,oversight);});return;}
 return renderView(kind,oversight);
}
async function renderView(kind,oversight){
 current?.staff?.destroy();
 const previous=document.getElementById('c09Communication');
 if(previous){
  previous.classList.remove('sc-dialog');
  previous.removeAttribute('aria-busy');
  previous.dir='rtl';
  previous.onclick=null;
 }

 const s={owner:owner(),generation,kind,oversight,folder:'inbox',page:1,people:[],folders:[],items:[],selected:null,ticket:0};
 if(kind==='chat'&&!oversight){
  const d=ui().dialog('c09Communication','الدردشة','<div class="sc-app" data-mosh-record></div>',{wide:true,dirty:true});
  s.dialog=d;current=s;d.dataset.kind='chat';d.dataset.oversight='false';
  d.classList.add('sc-dialog');d.classList.remove('c09-dialog');
  const holder=()=>({owner:s.owner,generation,pending:null,existing:[],uploads:new Map()});
  s.staff=window.MoshStaffChat.mount(d,{
   owner:s.owner,alive:()=>alive(s),guard:fn=>guard(s,fn),open,counts,
   request:(path,options)=>communicationRequest(s,path,options),
   holder,send,upload
  });
  d.onclose=()=>{
   if(!d.open&&current===s){
    s.staff.destroy();d.onclose=null;current=null;generation++;d.replaceChildren();
   }
  };
  return s.staff.init();
 }
 const d=ui().dialog('c09Communication',oversight?'رقابة التواصل — قراءة فقط':kind==='mail'?'البريد الإلكتروني':'الدردشة',`<div class="c09-app"><div class="c09-toolbar">${button('البريد الإلكتروني','mail')}${button('الدردشة','chat')}${!oversight?button(kind==='mail'?'+ رسالة جديدة':'+ محادثة جديدة','new','',kind==='mail'?'+ New Email':'+ New Chat'):''}<input type="search" data-c09-search placeholder="بحث في ${kind==='mail'?'الرسائل':'المحادثات'}" aria-label="بحث" data-mosh-language-attributes="{&quot;aria-label&quot;:[&quot;بحث&quot;,&quot;Search&quot;]}"><span data-c09-sync aria-live="polite"></span>${button('↻','refresh','aria-label="تحديث" title="تحديث"')}</div><div data-c09-error class="c09-error" role="alert" hidden></div><div class="c09-layout"><nav class="c09-folders" aria-label="المجلدات" data-mosh-language-attributes="{&quot;aria-label&quot;:[&quot;المجلدات&quot;,&quot;Folders&quot;]}"></nav><section class="c09-list" aria-label="قائمة الرسائل" data-mosh-language-attributes="{&quot;aria-label&quot;:[&quot;قائمة الرسائل&quot;,&quot;Message List&quot;]}"></section><section class="c09-reader" aria-label="محتوى الرسالة" data-mosh-language-attributes="{&quot;aria-label&quot;:[&quot;محتوى الرسالة&quot;,&quot;Message Content&quot;]}">${kind==='mail'?empty('اختر رسالة لقراءتها.','Select a message to read.'):empty('اختر موظفاً لبدء المحادثة.','Select an employee to start a chat.')}</section></div><small class="c09-policy"><span data-mosh-language-label="Correspondence is for work use. A separate oversight permission allows access, and every oversight view is logged."><span data-mosh-arabic-source>المراسلات مخصصة للعمل. يمكن الاطلاع عليها بصلاحية رقابة مستقلة، ويُسجّل كل اطلاع رقابي.</span></span></small></div>`,{wide:true,dirty:kind==='chat'&&!oversight});
 const language=window.MoshLanguage;
 if(language){
  const search=$('[data-c09-search]',d),refresh=$('[data-c09="refresh"]',d);
  language.setAttribute(search,'placeholder',kind==='mail'?'بحث في الرسائل':'بحث في المحادثات',kind==='mail'?'Search messages':'Search chats');
  language.setAttribute(search,'aria-label','بحث','Search');
  language.setAttribute(refresh,'title','تحديث','Refresh');
  language.setAttribute(refresh,'aria-label','تحديث','Refresh');
 }
 s.dialog=d;current=s;d.classList.add('c09-dialog');d.dataset.kind=kind;d.dataset.oversight=String(oversight);
 d.onclose=()=>{if(!d.open&&current===s){current=null;generation++;d.querySelector('.c09-app')?.replaceChildren();}};
 d.onclick=e=>{const b=e.target.closest('[data-c09]');if(b&&!b.disabled)handle(s,b).catch(ex=>error(d,ex));};
 let searchTimer; $('[data-c09-search]',d).oninput=()=>{clearTimeout(searchTimer);searchTimer=setTimeout(()=>{if(alive(s)){s.page=1;loadList(s);}},300);};
 try{s.directory=request('/directory');const [directory,folders]=await Promise.all([s.directory,request('/folders')]);if(!alive(s))return;s.people=directory.people;s.canOversee=directory.canOversee;s.folders=folders;renderFolders(s);await loadList(s);}catch(e){if(alive(s))error(d,e);}
}
function folderName(s){return labels[s.folder]||s.folders.find(f=>String(f.id)===s.folder)?.name||'مجلدي';}
function renderFolders(s){if(s.kind==='mail'&&!s.oversight){const heading=$('.r19-dialog-head h2',s.dialog);if(heading)(window.MoshLanguage?window.MoshLanguage.writeUiText(heading,window.MoshLanguage.uiTemplate(["البريد الإلكتروني — ",""],"Email — [MOSH0]",[folderCaption(s)]),"textContent"):(heading.textContent='البريد الإلكتروني — '+folderName(s)));}
const nav=$('.c09-folders',s.dialog);nav.innerHTML=s.oversight?'<strong><span data-mosh-language-label="Audited Oversight"><span data-mosh-arabic-source>رقابة مسجلة</span></span></strong><p><span data-mosh-language-label="View only. Employee correspondence cannot be edited."><span data-mosh-arabic-source>عرض فقط؛ لا تعديل لمراسلات الموظفين.</span></span></p>':s.kind==='mail'?Object.entries(labels).map(([id,label])=>button(showLabel(label),'folder',`data-id="${id}" aria-current="${s.folder===id?'page':'false'}"`)).join('')+'<hr><b><span data-mosh-language-label="My Folders"><span data-mosh-arabic-source>مجلداتي</span></span></b>'+s.folders.map(f=>button(E(f.name),'folder',`data-id="${E(f.id)}" aria-current="${s.folder===f.id?'page':'false'}"`)).join('')+button('+ إدارة المجلدات','folders','','+ Manage Folders'):button('+ محادثة جديدة','new','','+ New Chat');if(s.canOversee&&!s.oversight)nav.insertAdjacentHTML('beforeend','<hr>'+button('رقابة التواصل','oversight','','Communication Oversight'));}
async function loadList(s,quiet=false){if(s.staff)return s.staff.refresh();const ticket=++s.ticket;try{if(!quiet)clearError(s.dialog);let data;if(s.folder==='drafts'&&s.kind==='mail'&&!s.oversight){data={items:await request('/drafts'),page:1,lastPage:1};}else data=await request('/messages?'+new URLSearchParams({kind:s.kind,folder:s.folder,q:$('[data-c09-search]',s.dialog)?.value||'',page:s.page,oversight:s.oversight?'1':'0'}));if(!alive(s)||ticket!==s.ticket)return;s.items=data.items;s.lastPage=data.lastPage;s.page=data.page;renderList(s);const sync=$('[data-c09-sync]',s.dialog);(window.MoshLanguage?window.MoshLanguage.writeUiText(sync,window.MoshLanguage.uiTemplate(["محدّث ",""],"Updated [MOSH0]",[(new Date().toLocaleTimeString((window.MoshLanguage?.locale('ar-SY') ?? 'ar-SY'),{hour:'2-digit',minute:'2-digit'}))]),"textContent"):(sync.textContent='محدّث '+new Date().toLocaleTimeString((window.MoshLanguage?.locale('ar-SY') ?? 'ar-SY'),{hour:'2-digit',minute:'2-digit'})));}catch(e){if(alive(s)&&ticket===s.ticket){if(quiet)window.MoshLanguage ? window.MoshLanguage.setText($('[data-c09-sync]',s.dialog),'الاتصال متوقف مؤقتاً — إعادة المحاولة تلقائياً') : ($('[data-c09-sync]',s.dialog).textContent='الاتصال متوقف مؤقتاً — إعادة المحاولة تلقائياً');else error(s.dialog,e);}}}
function updateMessagePreviews(host){
 for(const preview of host.querySelectorAll('.c09-preview')){
  const more=preview.nextElementSibling;
  more.hidden=more.dataset.truncated!=='true' && preview.scrollWidth<=preview.clientWidth;
 }
}
function emptyFolder(s){
 const language=window.MoshLanguage;
 const caption=language?.uiTemplate(['مجلد «','» فارغ.'],'The “[MOSH0]” folder is empty.',[folderCaption(s)]);
 return `<p class="c09-empty">${language?.uiHtml(caption)??E('مجلد «'+folderName(s)+'» فارغ.')}</p>`;
}
function renderList(s){const host=$('.c09-list',s.dialog);host.innerHTML=s.items.map(m=>{const draft=s.folder==='drafts'&&!s.oversight;let title=draft?(m.data.subject||'مسودة بدون عنوان'):s.kind==='mail'?(m.subject||'بدون عنوان'):(m.groupId?m.subject:m.sender_id===s.owner?m.recipients[0]?.name:m.sender_name);const text=draft?m.data.body:m.body;const titleHtml=(draft?!m.data.subject:s.kind==='mail'&&!m.subject)?showLabel(title):E(title);return `<button type="button" class="c09-message ${!m.read_at&&!draft&&!m.is_sender?'c09-unread':''}" data-c09="select" data-id="${E(m.id)}" aria-pressed="${s.selected===m.id}"><span class="c09-message-top"><b>${titleHtml}</b><small>${E(stamp(m.created_at||m.updated_at))}</small></span><span>${draft?showLabel('مسودة'):E(m.sender_name)}</span><small class="c09-preview">${text?E(text.slice(0,110)):showLabel('مرفق')}</small><span class="c09-read-more" data-truncated="${(text||'').length>110}" hidden>${showLabel('قراءة المزيد')}</span></button>`;}).join('')||(s.kind==='mail'&&!s.oversight?emptyFolder(s):empty('لا توجد رسائل هنا.','No messages here.'));if(!host.previewObserver){
 host.previewObserver=new ResizeObserver(()=>updateMessagePreviews(host));
 host.previewObserver.observe(host);
}
updateMessagePreviews(host);
if(!s.items.length)return;host.insertAdjacentHTML('beforeend',`<div class="c09-pagination">${button('السابق','prev',s.page<=1?'disabled':'')}<span>${s.page} / ${s.lastPage||1}</span>${button('التالي','next',s.page>=s.lastPage?'disabled':'')}</div>`);}
async function select(s,id){const m=s.items.find(m=>m.id===id);if(!m)return;if(s.folder==='drafts'&&!s.oversight){await compose(s,{...m.data,draftId:m.id});return;}
 const ticket=(s.readTicket||0)+1;s.readTicket=ticket;s.selected=id;renderList(s);const message=await request('/messages/'+enc(id));if(!alive(s)||s.selected!==id||s.readTicket!==ticket)return;s.message=message;const readOnly=s.oversight||message.readOnly;
 $('.c09-reader',s.dialog).innerHTML=`<div class="c09-mail-head"><h2>${E(message.subject||'محادثة')}</h2><b>${E(message.sender_name)}</b><small><span data-mosh-language-label="To:"><span data-mosh-arabic-source>إلى:</span></span> ${E(message.recipients.map(p=>p.name).join('، '))} · ${E(stamp(message.created_at))}</small>${!readOnly?`<div class="c09-actions">${button('رد','reply')}${button('رد للجميع','reply-all')}${button('تحويل','forward')}${button(message.starred?'★ مميزة':'☆ تمييز','star')}${button('نقل إلى مجلد','move')}${button('أرشفة','archive')}${button(s.folder==='trash'?'استعادة':'حذف','trash')}${button('غير مقروءة','unread')}</div>`:'<small class="c09-policy"><span data-mosh-language-label="Oversight Access Logged"><span data-mosh-arabic-source>قراءة رقابية مسجلة</span></span></small>'}</div><div class="c09-mail-body">${window.MoshLinkText?.html(message.body)??E(message.body)}</div><div class="c09-attachments">${filesHtml(message.attachments)}</div>`;
 if(!readOnly){await request('/read',{method:'POST',body:{ids:[id]}});if(!alive(s))return;m.read_at=new Date().toISOString();renderList(s);counts();}
}
async function compose(s,seed={}){const who=owner(),holder={owner:who,generation,uploads:new Map(),existing:seed.attachmentKeys||[],pending:null};const d=ui().dialog('c09Compose','رسالة بريد جديدة',`<form class="c09-compose"><label><span data-mosh-language-label="To"><span data-mosh-arabic-source>إلى </span></span><input type="search" data-recipient-search placeholder="ابحث باسم الموظف أو القسم" data-mosh-language-attributes="{&quot;placeholder&quot;:[&quot;ابحث باسم الموظف أو القسم&quot;,&quot;Search by employee name or department&quot;]}"></label><fieldset class="c09-recipients"><legend><span data-mosh-language-label="Select Recipients"><span data-mosh-arabic-source>اختر المستلمين</span></span></legend>${s.people.map(p=>`<label data-person="${E(p.name+' '+(p.department||''))}"><input type="checkbox" name="recipient" value="${E(p.id)}" ${(seed.recipientIds||[]).includes(p.id)?'checked':''}><span>${E(p.name)} <small>${showLabel(p.department||'')}</small></span></label>`).join('')}</fieldset><label><span data-mosh-language-label="Subject"><span data-mosh-arabic-source>الموضوع</span></span><input name="subject" required maxlength="250" value="${E(seed.subject||'')}"></label><label><span data-mosh-language-label="Message"><span data-mosh-arabic-source>الرسالة</span></span><textarea name="body" rows="4" maxlength="20000">${E(seed.body||'')}</textarea></label><section class="ca-mail" data-mosh-record>
 <div class="ca-toolbar"><strong><span>${document.documentElement.lang.startsWith('en')?'Attachments':'المرفقات'}</span> <small data-ca-count></small></strong>
 <button type="button" data-ca="pick"><svg width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round"><path d="M21 11 12 20a6.4 6.4 0 0 1-9-9l9-9a4.4 4.4 0 0 1 6 6l-9 9a2.1 2.1 0 0 1-3-3l8-8"/></svg>${document.documentElement.lang.startsWith('en')?'Add files':'إضافة ملفات'}</button></div>
 <input type="file" name="attachments" multiple hidden><input type="hidden" data-ca-dirty>
 <div class="ca-list" aria-live="polite" hidden></div>
 </section><div data-c09-error class="c09-error" role="alert" hidden></div><footer class="c09-actions"><button type="submit" class="btn primary"><span data-mosh-language-label="Send"><span data-mosh-arabic-source>إرسال</span></span></button>${button('حفظ مسودة','save-draft')}${seed.draftId?button('حذف المسودة','delete-draft'):''}<button type="button" class="btn" data-r19-close="c09Compose"><span data-mosh-language-label="Cancel"><span data-mosh-arabic-source>إلغاء</span></span></button></footer></form>`,{wide:true,dirty:true});d.classList.add('c09-compose-dialog');d.removeAttribute('aria-busy');const f=$('form',d);$('[data-recipient-search]',d).oninput=e=>all('[data-person]',d).forEach(p=>p.hidden=!p.dataset.person.includes(e.target.value.trim()));
 const picker=$('[name=attachments]',f),submit=$('[type=submit]',f),save=$('[data-c09=save-draft]',f);
 const active=()=>d.open&&f.isConnected&&holder.generation===generation&&who===owner();
 const locked=()=>!active()||d.getAttribute('aria-busy')==='true';
 const sync=()=>{
  $('[data-ca-dirty]',f).value=tray.signature();
  $('[data-ca-count]',f).textContent=tray.count()?'('+tray.count()+')':'';
  submit.disabled=save.disabled=locked()||tray.failed();
 };
 const run=async fn=>{
  if(locked())return;
  busy(d,true);clearError(d);
  try{await fn();}
  catch(ex){if(active()&&!ex.attachmentFailed)error(d,ex);}
  finally{if(f.isConnected){busy(d,false);if(active())sync();}}
 };
 const tray=window.MoshAttachmentTray.mount($('.ca-list',f),{
  saved:holder.existing,locked,
  metadata:key=>{communicationOwner(holder);return api().request('/files/'+enc(key));},
  changed:removed=>{if(removed&&!tray.failed())clearError(d);sync();},error:message=>error(d,new Error(message)),
  retry:input=>run(()=>{holder.existing=tray.saved();return upload(input,holder);})
 });
 d.addEventListener('close',()=>tray.destroy(),{once:true});
 sync();ui().markClean(d);
 $('[data-ca=pick]',f).onclick=()=>picker.click();
 picker.onchange=()=>{clearError(d);tray.stage(picker.files);picker.value='';};
 async function persist(draft){
  if(tray.failed())return;
  const recipientIds=all('[name=recipient]:checked',f).map(x=>x.value);
  const body=$('[name=body]',f),subject=$('[name=subject]',f).value;
  if(!draft){
   const errors=[];
   if(!recipientIds.length)errors.push([$('[name=recipient]',f),'اختر مستلماً واحداً على الأقل.']);
   if(!body.value.trim()&&!tray.count())errors.push([body,'اكتب رسالة أو أرفق ملفاً.']);
   if(!window.MoshValidation09.report(errors))return;
  }
  holder.existing=tray.saved();
  const data={recipientIds,subject,body:body.value,replyTo:seed.replyTo||null,attachmentKeys:await upload(tray.input(),holder)};
  if(!active())return;
  if(draft)await communicationRequest(holder,'/drafts',{method:'POST',body:{...data,id:seed.draftId||null}});
  else await send(holder,{kind:'mail',...data,draftId:seed.draftId||null});
  if(!active())return;
  ui().close(d.id,true);ui().toast(draft?'تم حفظ المسودة.':'تم إرسال البريد.');
  if(alive(s))await loadList(s);
  if(!draft)counts();
 }
 f.onsubmit=e=>{e.preventDefault();return run(()=>persist(false));};
 save.onclick=()=>run(()=>persist(true));
 $('[data-c09="delete-draft"]',d)?.addEventListener('click',async()=>{if(!await MoshConfirm09('حذف هذه المسودة؟'))return;try{await communicationRequest(holder,'/drafts/'+enc(seed.draftId),{method:'DELETE'});if(who!==owner())return;ui().close(d.id,true);if(alive(s))loadList(s);}catch(ex){error(d,ex);}});
}
async function folders(s){const d=ui().dialog('c09Folders',window.MoshLanguage?.uiCaption('مجلداتي','My Folders')??'مجلداتي',`<form class="c09-actions"><input name="name" required maxlength="80" placeholder="اسم المجلد" aria-label="اسم المجلد" data-mosh-language-attributes="{&quot;placeholder&quot;:[&quot;اسم المجلد&quot;,&quot;Folder Name&quot;],&quot;aria-label&quot;:[&quot;اسم المجلد&quot;,&quot;Folder Name&quot;]}"><button class="btn primary" type="submit"><span data-mosh-language-label="Add"><span data-mosh-arabic-source>إضافة</span></span></button></form><div data-c09-error class="c09-error" role="alert" hidden></div><div class="c09-folder-editor">${s.folders.map(f=>`<div data-folder="${E(f.id)}"><input value="${E(f.name)}" maxlength="80" aria-label="اسم المجلد" data-mosh-language-attributes="{&quot;aria-label&quot;:[&quot;اسم المجلد&quot;,&quot;Folder name&quot;]}">${button('حفظ الاسم','rename')}${button('حذف','delete')}</div>`).join('')}</div><p class="c09-policy"><span data-mosh-language-label="Deleting a folder moves its messages back to Inbox or Sent. It does not delete the messages."><span data-mosh-arabic-source>حذف المجلد يعيد رسائله إلى الوارد أو المرسل؛ لا يحذف الرسائل.</span></span></p>`);async function refresh(){s.folders=await request('/folders');if(!alive(s))return;renderFolders(s);ui().close(d.id,true);folders(s);}
 $('form',d).onsubmit=async e=>{e.preventDefault();try{await request('/folders',{method:'POST',body:{name:$('[name=name]',d).value}});await refresh();}catch(ex){error(d,ex);}};d.onclick=async e=>{const b=e.target.closest('[data-c09]'),row=b?.closest('[data-folder]');if(!row)return;try{if(b.dataset.c09==='delete'){if(!await MoshConfirm09('حذف المجلد مع الاحتفاظ برسائله؟'))return;await request('/folders/'+enc(row.dataset.folder),{method:'DELETE'});if(s.folder===row.dataset.folder)s.folder='inbox';}else await request('/folders/'+enc(row.dataset.folder),{method:'PATCH',body:{name:$('input',row).value}});await refresh();await loadList(s);}catch(ex){error(d,ex);}};}
async function move(s){const d=ui().dialog('c09Move',window.MoshLanguage?.uiCaption('نقل إلى مجلد','Move to Folder')??'نقل إلى مجلد',`<div class="c09-people">${button((window.MoshLanguage?.markup('الوارد / المرسل','Inbox / Sent')??'الوارد / المرسل'),'move','data-id=""')}${s.folders.map(f=>button(E(f.name),'move',`data-id="${E(f.id)}"`)).join('')}</div>`);d.onclick=async e=>{const b=e.target.closest('[data-id]');if(!b)return;try{await request('/messages/'+enc(s.selected),{method:'PATCH',body:{folderId:b.dataset.id||null}});ui().close(d.id,true);if(alive(s)){s.selected=null;$('.c09-reader',s.dialog).innerHTML=empty('تم نقل الرسالة.','Message moved.');await loadList(s);}}catch(ex){error(d,ex);}};}
async function handle(s,b){const act=b.dataset.c09;if(!alive(s))return;if(act==='mail'||act==='chat')return open(act,s.oversight);if(act==='oversight')return open(s.kind,true);if(act==='refresh')return loadList(s);if(act==='new'&&!s.oversight&&s.kind==='mail')return compose(s);if(act==='folders')return folders(s);if(act==='folder'){s.folder=b.dataset.id;s.page=1;s.selected=null;s.message=null;s.items=[];(window.MoshLanguage?window.MoshLanguage.writeUiText($('.c09-list',s.dialog),window.MoshLanguage.uiTemplate(["جارٍ تحميل ","…"],"Loading [MOSH0]…",[folderCaption(s)]),"textContent"):($('.c09-list',s.dialog).textContent='جارٍ تحميل '+folderName(s)+'…'));$('.c09-reader',s.dialog).innerHTML=empty('اختر رسالة لقراءتها.','Select a message to read.');renderFolders(s);return loadList(s);}if(act==='select')return select(s,b.dataset.id);if(act==='prev'||act==='next'){s.page+=act==='next'?1:-1;return loadList(s);}if(!s.message||s.oversight)return;const m=s.message;
 if(['reply','reply-all','forward'].includes(act)){let ids=act==='forward'?[]:act==='reply-all'?[m.sender_id,...m.recipients.map(p=>p.id)]:[String(m.sender_id)===s.owner?m.recipients[0]?.id:m.sender_id];ids=[...new Set(ids)].filter(x=>x&&x!==s.owner&&s.people.some(p=>p.id===x));return compose(s,{recipientIds:ids,subject:(act==='forward'?'تحويل: ':'رد: ')+m.subject,body:'\n\n—— '+m.sender_name+' · '+stamp(m.created_at)+' ——\n'+m.body,replyTo:act==='forward'?null:m.id,attachmentKeys:act==='forward'?m.attachments.map(f=>f.key):[]});}
 if(act==='move')return move(s);let payload;if(act==='star')payload={starred:!m.starred};if(act==='archive')payload={box:'archive'};if(act==='trash')payload={box:s.folder==='trash'?'inbox':'trash'};if(act==='unread')payload={unread:true};if(payload){await request('/messages/'+enc(m.id),{method:'PATCH',body:payload});if(!alive(s))return;if(act==='star'){m.starred=!m.starred;(window.MoshLanguage?window.MoshLanguage.writeUiText(b,((m.starred)?(window.MoshLanguage.uiCaption('★ مميزة',"★ Starred")):(window.MoshLanguage.uiCaption('☆ تمييز',"☆ Star"))),"textContent"):(b.textContent=m.starred?'★ مميزة':'☆ تمييز'));}else{s.selected=null;$('.c09-reader',s.dialog).innerHTML=empty('تم تحديث الرسالة.','Message updated.');}await loadList(s);counts();}}
let lastCounts=null,countsBusy=false,lastBackgroundCount=-Infinity;
function onDashboard(){
 return !document.hidden&&document.getElementById?.('dashboardApp')?.classList.contains('active');
}
function checkAssignments(refs,previous){
 // These references are change hints, not an authoritative task list. Fetch
 // the permitted list once per change, including handoffs away from this user.
 const assigned=new Map(refs.map(ref=>[String(ref.id),Number(ref.version)]));
 lastCounts.assigned=assigned;
 const removed=previous&&[...previous.keys()].some(id=>!assigned.has(id));
 const changed=[...assigned].filter(([id,version])=>previous?.get(id)!==version);
 if(!removed&&!changed.length)return;
 const local=new Map((state.salesTasks||[]).map(t=>[String(t.id),Number(t._version)]));
 if(removed||changed.some(([id,version])=>!local.has(id)||local.get(id)<version)){
  window.MoshTaskInbox49.requestRefresh();
 }
}
function newerIncoming(marker,previous){
 if(typeof marker?.id!=='string'||!marker.id||typeof marker.at!=='string'||!marker.at)return false;
 return !previous||marker.at>previous.at||(marker.at===previous.at&&marker.id>previous.id);
}
async function counts(){
 const who=owner(),session=generation,background=document.hidden;
 const alerts=window.MoshAlerts19;
 if(!who||countsBusy||Date.now()<api().retryUntil||(background&&(!alerts?.desktopEnabled?.()||Date.now()-lastBackgroundCount<15000)))return;
 if(background)lastBackgroundCount=Date.now();
 countsBusy=true;
 try{
  const n=await request(background?'/counts?background=1':'/counts');if(who!==owner()||session!==generation)return;
  const previous=lastCounts?.who===who?lastCounts:null;
  const latestIncoming={...previous?.latestIncoming};
  const notices=[],incoming=[];
  for(const kind of ['chat','mail']){
   all('[data-c09-count='+kind+']').forEach(b=>{b.textContent=n[kind]>99?'99+':String(n[kind]||'');b.hidden=!n[kind];});
   const marker=n.latestIncoming?.[kind];
   // Retain the newest observed message when older unread mail resurfaces.
   const arrived=newerIncoming(marker,latestIncoming[kind]);
   if(arrived)latestIncoming[kind]=marker;
   if(previous&&(marker===undefined?n[kind]>previous[kind]:arrived)){
    notices.push(kind==='mail'?'وصلك بريد جديد':'وصلتك رسالة دردشة');
    const english=document.documentElement?.lang==='en';
    const [title,body]=kind==='mail'
     ? english?['New email','Open your inbox to read the message.']:['بريد جديد','افتح الوارد لقراءة الرسالة.']
     : english?['New chat message','Open chat to read the message.']:['رسالة دردشة جديدة','افتح الدردشة لقراءة الرسالة.'];
    incoming.push({id:'communication:'+kind+':'+(marker?.id??Date.now()),title,body,onClick:()=>{void open(kind);}});
   }
  }
  const notificationVersion=Number.isSafeInteger(n.notificationVersion)&&n.notificationVersion>=0?n.notificationVersion:null;
  lastCounts={who,chat:n.chat,mail:n.mail,latestIncoming,notificationVersion};
  if(notificationVersion!==null&&notificationVersion!==(previous?.notificationVersion??0)){
   void window.MoshAlerts19?.push?.();
  }
  if(notices.length){
   if(!document.hidden)ui().toast(notices.join(' · '));
   if(alerts?.notifyIncoming)alerts.notifyIncoming(incoming);
   else alerts?.queueSound?.(incoming.map(entry=>entry.id));
  }
  if(onDashboard()&&window.MoshTaskInbox49?.requestRefresh&&Array.isArray(n.assignedTasks)&&typeof state!=='undefined'){
   checkAssignments(n.assignedTasks,previous?.assigned);
   return;
  }
  if(!document.hidden&&!api().isSaving?.()&&typeof state!=='undefined'){
   const local=new Map((state.salesTasks||[]).map(t=>[String(t.id),t]));
   const taskNotices=[];
   let changed=false;
   for(const ref of n.assignedTasks||[]){
    const old=local.get(ref.id);if(Number(old?._version)>=ref.version)continue;
    const t=await api().request('/tasks/'+enc(ref.id));
    if(owner()!==who||generation!==session)return;
    if(!window.MoshEmployeeTasks41?.isMine(t))continue;
    const newlyAssigned=!old||!window.MoshEmployeeTasks41.isMine(old);
    api().acceptCreatedTask(t,who);changed=true;
    if(notificationVersion===null&&newlyAssigned)taskNotices.push('مهمة جديدة: '+t.title);
   }
   if(changed){
    document.dispatchEvent(new CustomEvent('mosh:tasks-refreshed'));
    const view=document.querySelector('.view.active'),key=view?.id.replace(/App$/,'');
    const workspace=typeof getProductiveConfig==='function'&&key?getProductiveConfig(key)?.workspaceId:null;
    const box=workspace&&document.getElementById(workspace);
    if(box?.querySelector('.design-board-head')&&!box.querySelector('.sales-task-card')&&typeof productiveTaskViewModes!=='undefined'&&productiveTaskViewModes[key]==='running'&&!view.contains(document.activeElement))renderProductiveRunningTasks(key);
   }
   if(taskNotices.length)ui().toast(taskNotices.join(' · '));
  }
 }catch(_){}finally{countsBusy=false;}
}
function navigationButton(kind,label,paths){
 const control=document.createElement('button');
 control.type='button';
 control.className='btn r35-ui-navigation';
 control.dataset.c09=kind;
 control.innerHTML='<span class="nav-icon"><svg viewBox="0 0 24 24" stroke-linecap="round" stroke-linejoin="round" stroke="currentColor" stroke-width="1.8" fill="none" aria-hidden="true">'+paths+'</svg></span>'+
   '<span class="nav-label">'+showLabel(label)+'</span>'+
   '<span id="c09-unread-'+kind+'" data-c09-count="'+kind+'" hidden></span>';
 control.setAttribute('aria-describedby','c09-unread-'+kind);
 for(const attr of ['title','aria-label']){
  if(window.MoshLanguage)window.MoshLanguage.setAttribute(control,attr,label);
  else control.setAttribute(attr,label);
 }
 return control;
}
function install(){
 if(!owner()||!window.MoshAuth37)return;
 void takeShare().catch(()=>ui()?.toast(document.documentElement.lang==='en'?'Please share again.':'أعد مشاركة الملف.'));
 const nav=$('#appSidebar .nav');
 if(nav&&!$('#c09Nav')){
  const block=document.createElement('div');
  block.id='c09Nav';
  block.innerHTML='<small><span data-mosh-language-label="Communication"><span data-mosh-arabic-source>التواصل</span></span></small>';
  block.append(
   navigationButton('mail','البريد الإلكتروني','<rect x="2.5" y="4.5" width="19" height="15" rx="2.7"/><path d="M3 6l9 7 9-7"/>'),
   navigationButton('chat','الدردشة','<path d="M5 17a8 8 0 1 1 4 2L3 21z"/><path d="M8 11.5h.15m3.8 0h.15m3.8 0h.15" stroke-width="2.3"/>')
  );
  block.onclick=e=>{const b=e.target.closest('[data-c09]');if(b)open(b.dataset.c09);};
  nav.insertBefore(block,nav.querySelector(':scope > #instructionsNavLink'));
 }
 const top=$('.top-actions');if(top&&!$('#c09Shortcut')){const b=document.createElement('button');b.id='c09Shortcut';b.className='btn r35-ui-navigation';b.type='button';(window.MoshLanguage?window.MoshLanguage.writeUiAttribute(b,"title",window.MoshLanguage.uiCaption('الدردشة',"Chat")):(b.title='الدردشة'));(window.MoshLanguage?window.MoshLanguage.writeUiAttribute(b,'aria-label',window.MoshLanguage.uiCaption('الدردشة',"Chat")):(b.setAttribute('aria-label','الدردشة')));b.innerHTML='<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 4h16v12H9l-5 4V4Z"/><path d="M8 8h8M8 12h5"/></svg><span data-c09-count="chat" hidden></span>';b.onclick=()=>open('chat');top.append(b);}counts();}
async function takeShare(incoming){
 const id=owner(),start=generation;
 const payload=incoming||await window.MoshShareReceiver?.take();
 const valid=()=>start===generation&&id&&id===owner();
 if(!payload||!valid())return;
 if(current?.dialog.open&&!current.staff){
  const previous=current;
  guard(previous,async()=>{
   if(valid()&&previous===current){
    await renderView('chat',false);
    if(valid()&&current?.staff&&alive(current))current.staff.receiveShare(payload);
   }
  });
  return;
 }
 await open('chat');
 if(valid()&&current?.staff&&alive(current))current.staff.receiveShare(payload);
}
// Shortcuts can reuse a tab which is already on the same URL.
window.addEventListener('hashchange',()=>{
 if(location.hash!=='#moshShare=clipboard'||!owner())return;
 history.replaceState(history.state,'',location.pathname+location.search);
 void takeShare({clipboard:true}).catch(()=>{});
});
async function poll(){if(pollBusy||!owner())return;pollBusy=true;try{await counts();if(!document.hidden&&current&&alive(current)&&current.dialog.getAttribute('aria-busy')!=='true')await loadList(current,true);}finally{pollBusy=false;}}
// Only the visible dashboard checks for assignments between regular chat polls.
let betweenPolls=false;
setInterval(()=>{
 betweenPolls=!betweenPolls;
 if(!betweenPolls)void poll();
 else if(onDashboard())void counts();
},2500);
document.addEventListener('visibilitychange',poll);
for(const type of ['mosh:ui-ready','mosh:login-complete'])document.addEventListener(type,install);for(const type of ['mosh:logout-complete','mosh:session-expired'])document.addEventListener(type,()=>{generation++;lastCounts=null;lastBackgroundCount=-Infinity;current?.staff?.destroy();current=null;all('dialog[id^=c09]').forEach(d=>{d._r19AfterSave=null;ui().close(d.id,true);d.replaceChildren();});all('[data-c09-count]').forEach(b=>{b.hidden=true;b.textContent='';});});
window.MoshCommunication09={open};install();
})();
