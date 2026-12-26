/* Employee conversations. Keep data in the active account's dialog only. */
(() => {
'use strict';
const wallpaper=`<svg class="sc-pattern" aria-hidden="true" xmlns="http://www.w3.org/2000/svg"><defs>
<pattern id="staffChatPattern" width="225" height="192" patternUnits="userSpaceOnUse" patternTransform="rotate(-11)">
<g fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.35">
<path d="M20 14l32 5-24 19 1-12zM30 26l22-7M20 49l-6 4m18-6-2 5m35-7 5-4 6 3-2-7 5-5-7-1-4-6-2 7-7 3 6 2z"/>
<g transform="translate(107 20) rotate(25)"><rect x="-16" y="-9" width="32" height="22" rx="5"/><circle r="7" cy="2"/><path d="M-6-9l2-4h8l2 4m3 5h3"/></g>
<path d="M142 8q5 7 0 13t0 13m11-24 2 3m10 5 4-4M180 38c-17-25 10-27 11-14 10-22 30-1 4 15l-9 4zm18 18 8-1 3-6 3 7 6 1-5 5 1 7-7-4-5 3 1-7z"/>
<circle cx="38" cy="85" r="14"/><path d="M32 83h1m9-2h1M33 90q7 6 12-3M9 96l-4-2m0-15 6-2M62 66l6 7 5-6 5 7 6-8m25 28c-16-13-5-35 13-31 20 4 18 30-2 31l-8 6 1-7m3-22 10 7-10 6zM151 61q7-8 13 1t11-2M151 89l8-9 6 11 12-11 6 10M198 96l6 2 4-5"/>
<g transform="translate(26 147) rotate(20)"><path d="M-9-12h23l-3 27H-6zm-2-6h27v6h-27zM1-24q2-5-2-6"/><circle r="5" cx="3" cy="1"/></g>
<path d="M50 118l6 5 6-5m-4 32 4 7 5-6 8 8m-13-28c13-23 24-13 35-8l-6 19-25-6zm11-2 17 4M96 166l8-6-2 11 9 4-9 3-3 9-5-9-8-2 8-4zm40-38v26c-11-4-15 11-3 7q5-1 5-8v-20l15-4v17c-12-2-12 11-3 8q6-2 5-7v-26zM181 128q5-16 13-7 17-7 14 11 9 9-6 11h-22q-13-12 1-15zM166 164l6 7m13-11-2 8m17 3 5-2"/>
<circle cx="87" cy="89" r="2"/><circle cx="125" cy="114" r="2"/><circle cx="173" cy="105" r="2"/><circle cx="38" cy="179" r="3"/><circle cx="95" cy="45" r="2"/><circle cx="210" cy="110" r="3"/>
</g></pattern></defs><rect width="100%" height="100%" fill="url(#staffChatPattern)"/></svg>`;
const paths={
search:'M20.5 20.5l-5-5M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0',
more:'M12 5v.2M12 12v.2M12 19v.2',
new:'M10 4H6a3 3 0 0 0-3 3v10a3 3 0 0 0 3 3h11a3 3 0 0 0 3-3v-4m-12 2 1-4 9-9 4 4-9 9-5 1zm8-11 4 4',
chat:'M4 17a9 9 0 1 1 4 3l-6 2zM8 10h8m-8 4h5',
phone:'M7 3l3 5-2 3c1 2 3 4 5 5l3-2 5 3-1 4c-9 1-18-8-17-17z',
video:'M4 6h10q2 0 2 2v8q0 2-2 2H4q-2 0-2-2V8q0-2 2-2M16 10l6-4v12l-6-4',
users:'M7.5 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M1 20v-1q0-4 6.5-4t6.5 4v1M15 4q6 3 0 8m2 3q5 0 5 5',
star:'M12 2l3 6.5 7 1-5 5 1 7-6-3.5-6 3.5 1-7-5-5 7-1z',pin:'M10 3h9v4l-1 1-1 6 2 2H5l2-3 3-6-1-1zm2 13-1 6',
archive:'M3 3h18v5H3zM5 8v12h14V8M10 12h4',
info:'M21 12a9 9 0 1 0-18 0 9 9 0 0 0 18 0M12 11v5m0-9v.2',
up:'M6 15l6-6 6 6',down:'M6 9l6 6 6-6',back:'M4 12h16m-7-7 7 7-7 7',x:'M6 6l12 12M18 6 6 18',
plus:'M12 4v16M4 12h16',clip:'M10 12l5-5a3 3 0 0 1 4 4L10 20a5 5 0 0 1-7-7L14 2',
smile:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M8 10h.4m7.2 0h.4M8 14q4 5 8 0',
check:'M1 13l5 5 12-12m-8 10 2 2L23 6',mic:'M9 5a3 3 0 1 1 6 0v7a3 3 0 0 1-6 0zM5 11v1a7 7 0 0 0 14 0v-1m-7 8v3',
send:'M22 3l-20 9 20 9-3-9zM2 12h16',reply:'M10 5l-8 7 8 7v-5q7-1 11 6-1-12-11-11z',
file:'M5 2h10l5 5v15H5zM14 2v6h6M9 12h7M9 16h5',task:'M10 5H5v16h15V5h-5M9 3h6v4H9zM9 13l2 2 5-5',
play:'M6 3l14 9-14 9z',forward:'M14 5l8 7-8 7v-5q-7-1-11 6 1-12 11-11z',
pic:'M3 4h18v16H3zM3 17l6-6 5 5 3-3 4 4M15 9h.5',
bell:'M4 17h16l-2-4V9a6 6 0 0 0-12 0v4zM10 20q2 3 4 0',clock:'M12 6v6l4 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0'
};
const I=(k,n=22)=>'<svg aria-hidden="true" viewBox="0 0 24 24" height="'+n+'" width="'+n+'" fill="'+(['play','send'].includes(k)?'currentColor':'none')+'" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="'+(k==='more'?3.6:1.8)+'"><path d="'+paths[k]+'"/></svg>';

Object.assign(paths,{
 share:'M8 11l8-5M8 13l8 5M8 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0M22 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0M22 19a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 whatsapp:'M4.3 17a9.4 9.4 0 1 1 3.1 3.1L2 22zM8.1 7.1l1.4 3-1.1 1.3a9.2 9.2 0 0 0 4.4 4l1.3-1.6 3.2 1.5c0 2-1.6 3-3.6 2.5C9.9 16.9 6 12.9 5.9 9.5c0-1.1.8-2.3 2.2-2.4z',
 external:'M6 18 18 6M6 6h12v12',trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
 unread:'M11 4H3v15h18V11M3 6l9 7 4-3M22 5a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
 mail:'M3 5h18v14H3zM3 6l9 7 9-7',copy:'M9 9H21V21H9zM15 5V3H3V15H5',
 reload:'M21 4v6h-6M21 10a9 9 0 1 0-1.5 7',one:'M3 12l6 6L21 5',
 pause:'M8 5v14M16 5v14',download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
 read:'M3 5h18v13h-9l-5 4v-4H3zM8 11l3 3 5-6'
});
const E=v=>window.MoshUI19.esc(v);
const english=()=>document.documentElement.lang==='en';
const T=(ar,en)=>english()?en:ar;
const btn=(icon,action,label,extra='')=>`<button type="button" class="sc-icon" data-sc="${action}" aria-label="${E(label)}" title="${E(label)}" ${extra}>${I(icon)}</button>`;
const plain=(action,text,extra='')=>`<button type="button" data-sc="${action}" ${extra}>${E(text)}</button>`;
const label=(icon,text)=>`${I(icon,18)}<span>${E(text)}</span>`;
const attr=id=>'data-key="'+E(id)+'"';
const query=values=>'/messages?'+new URLSearchParams({kind:'chat',...values});

const datestring=raw=>new Date(typeof raw==='string'&&/^\d{4}-\d\d-\d\d /.test(raw)?raw.replace(' ','T'):raw);
function dateParts(raw){
 const d=datestring(raw);
 if(isNaN(d))return {time:'',day:'',date:''};
 const day=d.toDateString(),yesterday=new Date();yesterday.setDate(yesterday.getDate()-1);
 const date=day===new Date().toDateString()?T('اليوم','Today'):day===yesterday.toDateString()?T('أمس','Yesterday'):
  d.toLocaleDateString(T('ar-SY-u-nu-latn','en-GB'),{month:'short',day:'numeric',...(d.getFullYear()!==new Date().getFullYear()?{year:'numeric'}:{})});
 return {day,date,time:d.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})};
}
function avatar(name,group=false){
 const hue=Array.from(name||'M').reduce((a,b)=>(a*31+b.codePointAt(0))%360,7);
 const letters=String(name||'').trim().split(/\s+/).slice(0,2).map(x=>Array.from(x)[0]).join(' ');
 return `<span class="sc-avatar" style="--hue:${hue}" aria-hidden="true">${group?I('users',26):E(letters)}</span>`;
}
function receipt(m){
 const count=m.readCount??Object.keys(m.readBy||{}).length,total=m.recipientCount??(m.recipients?.length||0);
 const seen=m.receipt?m.receipt==='read':total>0&&count===total;
 const text=seen?T('تمت القراءة','Read'):count?T('قرأها ','Read by ')+count+' / '+total:T('تم الإرسال','Sent');
 return `<span class="sc-receipt ${seen?'sc-seen':''}" title="${E(text)}" aria-label="${E(text)}">${I(seen?'check':'one',17)}</span>`;
}
function audioFile(f){return /^audio\//i.test(f.mime)||/^voice-.*\.(?:webm|m4a|ogg)$/i.test(f.name);}
function excerpt(m){
 return m.body?.trim()||((m.attachments||[]).some(audioFile)?T('رسالة صوتية','Voice message'):m.attachments?.[0]?.name)||'';
}
function richText(body){
 if(window.MoshLinkText)return window.MoshLinkText.html(body,part=>E(part).replace(/(^|\s)([*_~\x60])([^\n]{1,500}?)\2(?=$|[\s.,!?؟،])/g,(_,gap,mark,content)=>{
  const tag=({'*':'strong','_':'em','~':'s'})[mark]||'code';
  return gap+'<'+tag+'>'+content+'</'+tag+'>';
 }));
 // Format text nodes only. No markup, remote embeds or HTML from messages.
 return String(body||'').split(/(https?:\/\/[^\s<>"']+)/ig).map((part,i)=>{
  if(i%2)return `<a href="${E(part)}" rel="noopener noreferrer" target="_blank">${E(part)}</a>`;
  return E(part).replace(/(^|\s)([*_~\x60])([^\n]{1,500}?)\2(?=$|[\s.,!?؟،])/g,(_,gap,mark,content)=>{
   const tag=({ '*':'strong','_':'em','~':'s' })[mark]||'code';
   return gap+'<'+tag+'>'+content+'</'+tag+'>';
  });
 }).join('');
}
function mine(m,id){return String(m.sender_id)===id;}
function visibleIn(el,root){
 const a=el.getBoundingClientRect(),b=root.getBoundingClientRect();
 return a.height>0&&b.height>0&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>=Math.min(32,a.height*.65);
}
const scope=c=>c.groupId?{groupId:c.groupId}:{peer:c.peer};
const target=c=>c.groupId?{groupId:c.groupId}:{recipientIds:[c.peer]};
function mergeList(previous,fresh,filter,append){
 const key=m=>filter==='starred'?m.id:m.thread_key||m.id;
 const entries=rows=>rows.map(m=>[key(m),m]);
 // Refresh the top of a paged list without replacing fresh receipts with older copies.
 const rows=new Map(entries(append?previous:fresh));
 for(const m of append?fresh:previous){
  if(append||!rows.has(key(m)))rows.set(key(m),m);
 }
 return [...rows.values()];
}
function mount(dialog,ctx){
 const {request,owner}=ctx;
 const app=dialog.querySelector('.sc-app');
 const $=(s,r=app)=>r.querySelector(s),all=(s,r=app)=>[...r.querySelectorAll(s)];
 const signal=new AbortController();
 const live=()=>!signal.signal.aborted&&ctx.alive();
 const active=c=>live()&&!!c&&c===current;
 // Playback and searches are not employee drafts. Only composing should trigger the exit guard.
 dialog._r19TrackDirty=false;
 const media=matchMedia('(max-width: 760px)');
 let current=null,directory=[],ready=false,canOversee=false,filter='all',items=[],listPage=1,listTicket=0,listTimer,noticeTimer,online=true;
 let actionId=null,drawerMode='',forwarding=null,groupHolder,inviteBusy=false,optionsTarget=null;
 let menuThread=null,deleting=null,savingThread=false,archivedCount=0,archivedUnreadCount=0;
 const labels={all:T('الكل','All'),unread:T('غير المقروءة','Unread'),groups:T('المجموعات','Groups'),starred:T('المميزة','Starred')};
 const policy=T('المراسلات مخصّصة للعمل. يمكن الاطلاع عليها بصلاحية رقابة مستقلة، ويُسجّل كل اطلاع رقابي.','Work correspondence is subject to separately authorized, logged oversight.');
 dialog.dir=T('rtl','ltr');
 app.innerHTML=`<nav class="sc-rail" aria-label="${T('التواصل','Communication')}">
   <span class="sc-brand">M</span>
   ${btn('chat','all',T('المحادثات','Chats'))}
   ${btn('users','groups',labels.groups)}
   ${btn('star','starred',T('الرسائل المميزة','Starred messages'))}
   ${btn('mail','mail',T('البريد الإلكتروني','Mail'))}
   <span class="sc-grow"></span>${btn('info','policy',T('خصوصية المحادثة','Chat privacy'))}${btn('x','close',T('إغلاق','Close'))}
  </nav>
  <aside class="sc-side">
   <div class="sc-heading"><h2>${T('المحادثات','Chats')}</h2>
    <a class="sc-whatsapp" href="https://web.whatsapp.com/" target="_blank" rel="noopener noreferrer" title="${T('فتح واتساب ويب في تبويب جديد','Open WhatsApp Web in a new tab')}">
     ${I('whatsapp',20)}${T('واتساب','WhatsApp')}${I('external',14)}</a>
    ${btn('new','new',T('محادثة جديدة','New chat'))}
    ${btn('more','list-menu',T('خيارات المحادثات','Chat options'))}
    ${btn('x','close',T('إغلاق','Close'))}</div>
   <label class="sc-search">${I('search',19)}<input type="search" maxlength="200" data-sc-list-search placeholder="${T('بحث في المحادثات','Search chats')}" aria-label="${T('بحث في المحادثات','Search chats')}"></label>
   <div class="sc-chips">${Object.entries(labels).map(([k,v])=>plain(k,v)).join('')}</div>
   <button type="button" data-sc="archived" class="sc-archive" aria-pressed="false">
    ${I('archive',20)}<span>${T('المؤرشفة','Archived')}</span><small></small><strong hidden></strong>
   </button>
   <div class="sc-list" aria-label="${T('قائمة المحادثات','Chat list')}"></div>
   <div class="sc-status" role="status" hidden></div>
  </aside>
  <main class="sc-main" tabindex="-1"></main>
  <div class="sc-drawer" hidden></div>
  <div class="sc-popup" hidden></div>
  <div class="sc-notice" role="status" hidden></div>
  <div class="sc-confirm" hidden>
   <div role="alertdialog" aria-modal="true" aria-labelledby="sc-delete-title" aria-describedby="sc-delete-detail">
    <h3 id="sc-delete-title">${T('حذف المحادثة عندي؟','Delete chat for me?')}</h3>
    <p id="sc-delete-detail"></p>
    <div>${plain('cancel-delete',T('إلغاء','Cancel'))}${plain('confirm-delete',T('حذف عندي','Delete for me'))}</div>
   </div>
  </div>`;
 const main=$('.sc-main'),list=$('.sc-list'),drawer=$('.sc-drawer'),popup=$('.sc-popup'),search=$('[data-sc-list-search]');
 const archive=$('.sc-archive'),confirmation=$('.sc-confirm');
 function notice(message){
  if(!live())return;
  const box=$('.sc-notice');
  clearTimeout(noticeTimer);box.textContent=message;box.hidden=false;
  noticeTimer=setTimeout(()=>box.hidden=true,4000);
 }
 const fail=e=>notice(e?.message||T('تعذر إتمام الطلب.','Request failed.'));
 function disconnected(flag){
  const banner=$('.sc-status');
  if(!live()||online===!flag)return;
  online=!flag;banner.hidden=!flag;
  banner.textContent=flag?T('انقطع الاتصال، سنحاول مجدداً…','Offline, retrying…'):'';
 }
 function resetMain(){
  main.innerHTML=`<div class="sc-welcome">${I('chat',66)}<h2>${T('محادثات الموظفين','Staff chats')}</h2><p>${T('اختر محادثة أو ابدأ محادثة جديدة.','Choose a chat or start a new one.')}</p>${plain('new',T('بدء محادثة','Start chat'),'class="sc-primary"')}<small>${policy}</small></div>`;
  delete app.dataset.open;
 }
 resetMain();
 function person(id){return directory.find(p=>String(p.id)===String(id));}
 function chatOf(m){
  if(m.groupId)return {groupId:m.groupId,title:m.subject};
  const peer=String(m.peer||(mine(m,owner)?m.recipients?.[0]?.id:m.sender_id)||'');
  return {peer,title:person(peer)?.name||(mine(m,owner)?m.recipients?.[0]?.name:m.sender_name)||T('موظف','Employee'),department:person(peer)?.department};
 }
 const same=(a,b)=>!!a&&!!b&&(a.groupId?'g'+a.groupId:'p'+a.peer)===(b.groupId?'g'+b.groupId:'p'+b.peer);
 function renderList(hasMore=false){
  all('.sc-chips button,.sc-rail button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.sc===filter)));
  archive.setAttribute('aria-pressed',String(filter==='archived'));
  $('small',archive).textContent=archivedCount?'('+archivedCount+')':'';
  const archivedBadge=$('strong',archive);
  archivedBadge.hidden=!archivedUnreadCount;
  archivedBadge.textContent=String(archivedUnreadCount);
  archivedBadge.setAttribute('aria-label',T('محادثات مؤرشفة غير مقروءة','Unread archived chats')+' '+archivedUnreadCount);
  const html=items.map(m=>{
   const c=chatOf(m),dt=dateParts(m.created_at),unread=filter==='starred'?0:Number(m.unreadCount||0);
   const manual=filter!=='starred'&&m.manualUnread&&!unread;
   const pin=m.pinned&&filter!=='starred'?`<span class="sc-pin" role="img" aria-label="${T('مثبّتة','Pinned')}">${I('pin',16)}</span>`:'';
   const badge=unread?`<strong>${unread>99?'99+':unread}</strong>`:manual?
    `<i class="sc-manual-dot" role="img" title="${T('غير مقروءة','Unread')}" aria-label="${T('غير مقروءة','Unread')}"></i>`:'';
   const preview=m.typing?T('يكتب الآن…','Typing…'):((m.groupId&&!mine(m,owner)&&m.groupId!==m.id?m.sender_name+T('، ',': '):'')+excerpt(m));
   return `<div class="sc-row"><button class="sc-item" type="button" data-sc="thread" ${attr(m.id)} aria-current="${same(c,current)}">
     ${avatar(c.title,!!c.groupId)}<span class="sc-title"><b dir="auto">${E(c.title)}</b>
      <span class="sc-snippet ${m.typing?'sc-typing':''}">${mine(m,owner)&&!m.typing?receipt(m):''}${m.attachments?.length?I(audioFile(m.attachments[0])?'mic':'clip',15):''}<bdi>${E(preview.slice(0,160))}</bdi></span></span>
     <span class="sc-trail ${unread||manual?'sc-unread':''}"><time>${dt.date===T('اليوم','Today')?dt.time:dt.date}</time>
     <span class="sc-marks">${pin}${badge}${m.starred&&!badge?I('star',15):''}</span></span></button>
     ${filter==='starred'?'':btn('down','row-menu',T('خيارات محادثة ','Chat options for ')+c.title,attr(m.id)+' aria-haspopup="true" aria-expanded="false"')}</div>`;
  }).join('')||`<p class="sc-empty">${search.value?T('ما في نتائج مطابقة','No results'):filter==='archived'?T('لا توجد محادثات مؤرشفة','No archived chats'):filter==='unread'?T('كل المحادثات مقروءة','All caught up'):filter==='starred'?T('ما في رسائل مميزة بعد','No starred messages yet'):T('ابدأ محادثة من زر القلم','Start a chat using the pencil')}</p>`;
  const next=html+(hasMore?plain('next',T('عرض المزيد','Show more'),'class="sc-next"'):'');
  if(list._content!==next){
   const focus=list.contains(document.activeElement)?document.activeElement.dataset:null;
   const top=list.scrollTop;list.innerHTML=next;list._content=next;list.scrollTop=top;
   if(focus)all('button',list).find(b=>b.dataset.key===focus.key&&b.dataset.sc===focus.sc)?.focus({preventScroll:true});
  }
 }
 let hasMore=false;
 async function loadList(append=false){
  const ticket=++listTicket,q=search.value.trim(),page=append?listPage+1:1;
  const valid=()=>live()&&ticket===listTicket&&q===search.value.trim();
  const result=await request(query({filter,q,page}));
  if(!valid())return;
  // Reconcile the pages the employee has loaded. Merging a fresh first page
  // into stale rows can leave a deleted chat visible on another device.
  let next=append?mergeList(items,result.items,filter,true):result.items;
  const last=append?page:Math.min(listPage,result.lastPage||1);
  for(let n=2;!append&&n<=last;n++){
   const batch=await request(query({filter,q,page:n}));
   if(!valid())return;
   next=mergeList(next,batch.items,filter,true);
  }
  archivedCount=Number(result.archivedCount||0);archivedUnreadCount=Number(result.archivedUnreadCount||0);
  items=next;listPage=last;
  hasMore=listPage<result.lastPage;renderList(hasMore);
 }
 function refilter(value){
  filter=value;listPage=1;items=[];list.scrollTop=0;++listTicket;renderList();
  return loadList();
 }
 search.oninput=()=>{clearTimeout(listTimer);listTimer=setTimeout(()=>{if(live())refilter(filter).catch(fail);},220);};
 async function init(){
  try{
   const info=await request('/directory');
   if(!live())return;
   directory=info.people;canOversee=info.canOversee;ready=true;
   await loadList();disconnected(false);
  }catch(e){fail(e);disconnected(true);}
 }
 async function refresh(){
  if(!live()||savingThread||deleting||!popup.hidden)return;
  if(!ready)return init();
  try{
   const c=current;
   await Promise.all([loadList(),c&&!c.loading?load(c,c.moreNew?'metadata':'sync'):null]);disconnected(false);
  }catch(e){if(live())disconnected(true);}
 }


 function fileCard(f,i,m){
  const extra=attr(m.id)+' data-file="'+i+'"',name=E(f.name);
  const number=window.MoshAttachmentTray.ordinal(m.attachments,f);
  const share=window.MoshStaffShare?.isShareable(f)?btn('share','share-file',T('مشاركة عبر واتساب','Share via WhatsApp'),extra):'';
  const info=window.MoshAttachmentTray.size(f.size)+(number?' · '+number:'');
  if(audioFile(f)){
   return `<div class="sc-voice" ${extra}>${btn('play','play',T('تشغيل الصوت','Play audio'),extra)}
    <div><input aria-label="${T('موضع التشغيل','Playback position')}" type="range" min="0" value="0" max="100" step=".1" disabled>
    <small dir="ltr">${info}</small></div>
    ${share}${btn('download','download',T('تنزيل','Download'),extra)}</div>`;
  }
  const image=/^image\/(png|jpeg|webp|gif)$/i.test(f.mime);
  return `<div class="sc-document"><button type="button" data-sc="preview" ${extra}>
    ${image?`<img alt="" loading="lazy" src="${E(contentUrl(f))}">`:`<span class="sc-doc-type">${E(f.name.split('.').pop().toUpperCase().slice(0,5))}</span>`}
    <span><b dir="auto">${name}</b><small dir="ltr">${info}</small></span>
    </button>${share}${btn('download','download',T('تنزيل','Download'),extra)}</div>`;
 }
 function contentUrl(f){
  const base=window.MoshApi.baseUrl||window.API_BASE_URL||'/api';
  return base.replace(/\/$/,'')+'/files/'+encodeURIComponent(f.key)+'/content';
 }
 const mmss=n=>String(Math.floor(n/60))+':'+String(Math.floor(n%60)).padStart(2,'0');
 function stopVoice(c){
  if(!c?.audio)return;
  const {player,control}=c.audio;
  player.pause();player.removeAttribute('src');player.load();control.innerHTML=I('play');c.audio=null;
 }
 async function playVoice(c,b,f){
  let audio=c.audio;
  if(!audio||audio.control!==b){
   stopVoice(c);
   const player=new Audio(),box=b.closest('.sc-voice'),slider=$('input',box),clock=$('small',box);
   audio=c.audio={player,control:b};
   player.src=contentUrl(f)+'?preview=1';
   const update=()=>{
    if(!active(c)||!Number.isFinite(player.duration))return;
    slider.disabled=false;slider.value=100*player.currentTime/player.duration||0;
    clock.textContent=mmss(player.currentTime)+' / '+mmss(player.duration);
   };
   slider.oninput=()=>{if(Number.isFinite(player.duration))player.currentTime=player.duration*slider.value/100;};
   player.ontimeupdate=player.ondurationchange=update;
   player.onpause=player.onplay=()=>{
    b.innerHTML=I(player.paused?'play':'pause');
    b.title=player.paused?T('تشغيل الصوت','Play audio'):T('إيقاف مؤقت','Pause');
    b.setAttribute('aria-label',b.title);
   };
  }
  if(!audio.player.paused)return audio.player.pause();
  try{await audio.player.play();}catch{if(active(c)&&c.audio===audio)notice(T('تعذّر تشغيل الصوت. يمكنك تنزيل الملف.','Playback unavailable. Download the file instead.'));}
 }
 function messageHtml(c,m,previous,byId){
  const own=mine(m,owner),date=dateParts(m.created_at),newDay=!previous||dateParts(previous.created_at).day!==date.day;
  const marker=c.boundary===m.id,first=newDay||marker||previous?.sender_id!==m.sender_id||previous?.id===c.groupId;
  let html=newDay?`<div class="sc-day"><span>${E(date.date)}</span></div>`:'';
  if(marker)html+=`<div class="sc-boundary"><span>${T('رسائل غير مقروءة','Unread messages')}</span></div>`;
  if(m.groupId===m.id)return html+`<div class="sc-day"><span>${E(m.body)}</span></div>`;
  const quote=m.reply_to&&(byId.get(m.reply_to)||m.replyPreview);
  return html+`<article class="sc-line ${own?'sc-own':'sc-other'} ${first?'sc-first':''}" data-msg="${E(m.id)}">
   <div class="sc-bubble">
    ${c.groupId&&!own&&first?`<strong class="sc-sender">${E(m.sender_name)}</strong>`:''}
    ${quote?`<button type="button" class="sc-quote" data-sc="jump" ${attr(quote.id)}><strong>${E(quote.sender_name)}</strong><bdi>${E(excerpt(quote).slice(0,180))}</bdi></button>`:''}
    ${(m.attachments||[]).map((f,i)=>fileCard(f,i,m)).join('')}
    <div class="sc-textline">${m.body?`<span class="sc-body" dir="auto">${richText(m.body)}</span>`:''}
     <button class="sc-meta" type="button" data-sc="message" ${attr(m.id)} title="${T('خيارات الرسالة','Message options')}" aria-label="${T('خيارات الرسالة','Message options')} ${date.time}">
      ${m.starred?I('star',13):''}<time>${date.time}</time>${own?receipt(m):''}
     </button>
    </div>
   </div>
   ${btn('down','message',T('خيارات الرسالة','Message options'),attr(m.id))}
  </article>`;
 }
 function atEnd(c){return !c.moreNew&&c.feed.scrollHeight-c.feed.scrollTop-c.feed.clientHeight<32;}
 function anchor(c){
  const el=all('[data-msg]',c.feed).find(el=>el.getBoundingClientRect().bottom>c.feed.getBoundingClientRect().top);
  return el?{id:el.dataset.msg,y:el.getBoundingClientRect().top-c.feed.getBoundingClientRect().top}:null;
 }
 function findNode(c,id){return all('[data-msg]',c.feed).find(el=>el.dataset.msg===id);}
 function restore(c){
  if(!active(c)||!c.feed.clientHeight)return;
  if(c.follow&&!c.moreNew)c.feed.scrollTop=c.feed.scrollHeight;
  else if(c.anchor){
   const node=findNode(c,c.anchor.id);
   if(node)c.feed.scrollTop+=node.getBoundingClientRect().top-c.feed.getBoundingClientRect().top-c.anchor.y;
  }
  updateBottom(c);
 }
 function updateBottom(c){
  if(!active(c))return;
  c.jump.hidden=atEnd(c);
  if(c.jump.hidden)c.pending.clear();
  const num=$('span',c.jump);num.hidden=!c.pending.size;num.textContent=String(c.pending.size);
 }
 function markVisible(c){
  clearTimeout(c.readTimer);
  c.readTimer=setTimeout(async()=>{
   if(!active(c)||document.hidden||!document.hasFocus()||c.reading||!drawer.hidden||!popup.hidden||deleting||savingThread)return;
   if(document.querySelector('dialog[open]:not(#c09Communication)')||!$('.scc-pop',main)?.hidden)return;
   const ids=all('[data-row]',c.feed).filter(node=>{
    const m=c.byId.get(node.dataset.row);
    const msg=$('[data-msg]',node)||node;
    return m&&!mine(m,owner)&&!m.read_at&&visibleIn(msg,c.feed);
   }).map(node=>node.dataset.row).slice(0,100);
   if(!ids.length)return;
   c.reading=true;
   try{
    await request('/read',{method:'POST',body:{ids}});
    if(!active(c))return;
    for(const id of ids){
     c.pending.delete(id);c.seen.add(id);
     const m=c.byId.get(id);if(m)m.read_at=m.read_at||new Date().toISOString();
    }
    updateBottom(c);void ctx.counts();void loadList().catch(()=>disconnected(true));
   }catch{if(active(c))disconnected(true);}
   finally{c.reading=false;}
  },380);
 }
 function draw(c,mode){
  const {feed,byId}=c;
  const before=feed.scrollTop;
  const rows=Array.from(byId.values()).sort((a,b)=>a.id.localeCompare(b.id));
  c.rows=rows;
  if(mode==='initial'||mode==='around')c.boundary=rows.find(m=>!mine(m,owner)&&!m.read_at&&m.id!==m.groupId)?.id;
  if(!c.follow)c.anchor=anchor(c);
  // Keep unchanged nodes so voice playback, focus and previews survive polling.
  const pool=new Map(all('[data-row]',feed).map(n=>[n.dataset.row,n]));
  let prev=null,node=feed.firstElementChild;
  for(const m of rows){
   let el=pool.get(m.id);
   const html=messageHtml(c,m,prev,byId);
   if(!el){el=document.createElement('div');el.dataset.row=m.id;}
   if(el._scHtml!==html){
    if(el.contains(c.audio?.control||null))stopVoice(c);
    el.innerHTML=html;el._scHtml=html;
   }
   if(node!==el)feed.insertBefore(el,node);
   node=el.nextElementSibling;prev=m;pool.delete(m.id);
  }
  for(const el of pool.values())el.remove();
  $('.sc-empty',feed)?.remove();
  if(!rows.length)feed.innerHTML=`<div class="sc-empty">${T('ابدأ المحادثة برسالة','Start the conversation')}</div>`;
  if(!c.follow&&!c.anchor)feed.scrollTop=before;
  restore(c);markVisible(c);
 }
 function updateHeading(c){
  const meta=c.meta||{},members=meta.members||[],typing=meta.typing;
  const names=members.map(p=>String(p.id)===owner?T('أنت','You'):p.name).join(T('، ',', '));
  const status=typing?((c.groupId&&meta.typingNames?.length?meta.typingNames.join(T('، ',', '))+' ':'')+T('يكتب الآن…','Typing…')):
   c.groupId?names:([meta.online?T('متصل الآن','Online'):'',c.department].filter(Boolean).join(' · '));
  const slot=$('.sc-activity',main);slot.textContent=status;
  slot.classList.toggle('sc-typing',!!typing);slot.classList.toggle('sc-online',!!meta.online&&!typing);
 }
 async function load(c,mode='initial',pivot){
  if(!active(c))return;
  const seq=++c.ticket;
  c.loading=true;
  const params=mode==='older'?{before:c.rows[0].id}:mode==='newer'?{after:c.rows.at(-1).id}:mode==='around'?{around:pivot}:{};
  try{
   const page=await request(query({...scope(c),...params}));
   if(!active(c)||seq!==c.ticket)return;
   const previous=c.meta;
   c.meta=page.thread||{};updateHeading(c);
   // Another signed-in device may have cleared this chat since the last poll.
   if(previous&&c.meta.clearedThrough&&previous.clearedThrough!==c.meta.clearedThrough){
    c.composer.clearReplyThrough?.(c.meta.clearedThrough);
    closeMenu();closePanel();clearTimeout(c.searchTimer);
    c.hits=[];c.term='';c.find.hidden=true;$('input',c.find).value='';
    if(!['sync','initial','metadata'].includes(mode))return load(c,'initial');
    mode='initial';
   }
   if(mode==='metadata')return;
   const chunk=page.items;
   if(mode==='initial'||mode==='around'){
    c.byId.clear();c.seen.clear();c.pending.clear();c.anchor=null;c.follow=mode==='initial';
    c.moreOld=page.hasOlder??page.lastPage>1;c.moreNew=!!page.hasNewer;
   }else if(mode==='older')c.moreOld=page.hasOlder;
   else if(mode==='newer')c.moreNew=page.hasNewer;
   else if(mode==='sync'&&chunk.length&&c.rows.length&&page.hasOlder&&!chunk.some(m=>c.byId.has(m.id))){
    // A burst larger than a page must not leave an unmarked gap in the middle.
    if(!c.follow){c.moreNew=true;updateBottom(c);return;}
    c.byId.clear();c.moreOld=true;
   }
   let changed=mode!=='sync';
   const tail=c.rows.at(-1)?.id;
   for(const entry of chunk){
    if(c.seen.has(entry.id)&&!entry.read_at)entry.read_at=c.byId.get(entry.id)?.read_at;
    const old=c.byId.get(entry.id);
    if(!old||JSON.stringify(old)!==JSON.stringify(entry))changed=true;
    if(!old&&mode==='sync'&&!c.follow&&!mine(entry,owner)&&(!tail||entry.id>tail))c.pending.add(entry.id);
    c.byId.set(entry.id,entry);
   }
   if(changed)draw(c,mode);else markVisible(c);
   if(mode==='around')highlight(c,pivot);
   if(!previous&&c.meta.manualUnread)void clearReminder(c).catch(fail);
  }finally{if(seq===c.ticket)c.loading=false;}
 }
 function highlight(c,id){
  if(!active(c))return;
  const node=findNode(c,id);
  if(!node)return;
  c.follow=false;
  c.feed.scrollTop+=node.getBoundingClientRect().top-c.feed.getBoundingClientRect().top-c.feed.clientHeight*.42;
  node.classList.remove('sc-found');void node.offsetWidth;node.classList.add('sc-found');
  c.anchor=anchor(c);updateBottom(c);markVisible(c);
 }
 function jumpTo(c,id){
  if(c.byId.has(id))highlight(c,id);else return load(c,'around',id);
 }
 function bottom(c){
  if(c.moreNew)return load(c,'initial');
  c.follow=true;c.anchor=null;restore(c);markVisible(c);
 }
 function sendTyping(c,on){
  if(!active(c))return;
  clearTimeout(c.typingTimer);
  if(on)c.typingTimer=setTimeout(()=>sendTyping(c,false),3000);
  if(on&&c.typed&&Date.now()-c.typed<3000)return;
  if(!on&&!c.typed)return;
  c.typed=on?Date.now():0;
  request('/typing',{method:'POST',body:{...scope(c),typing:on}}).catch(()=>{});
 }
 function leave(){
  const c=current;if(!c)return;
  sendTyping(c,false);clearTimeout(c.typingTimer);clearTimeout(c.readTimer);clearTimeout(c.searchTimer);
  c.resize.disconnect();c.composer?.destroy();stopVoice(c);current=null;
 }
 function discardAnd(fn){
  if(current?.composer?.busy())return;
  dialog._r19TrackDirty=!!current?.composer.hasDraft();
  ctx.guard(()=>{if(live()){dialog._r19TrackDirty=false;fn();}});
 }
 async function submit(c,{body,attachments,replyTo}){
  if(!active(c)||main.inert)return false;
  const holder=c.holder;
  const keys=await ctx.upload(attachments,holder);
  if(!active(c))return false;
  const delivered=await ctx.send(holder,{kind:'chat',...target(c),body,attachmentKeys:keys,...(replyTo?{replyTo}:{})});
  if(!active(c))return false;
  c.holder=ctx.holder();sendTyping(c,false);
  if(c.moreNew)await load(c,'initial').catch(fail);
  else{
   ++c.ticket;c.loading=false;c.follow=true;
   c.byId.set(delivered.id,delivered);draw(c,'sent');
  }
  void loadList().catch(()=>disconnected(true));
  return true;
 }
 function openThread(info,pivot,incoming){
  if(incoming&&same(current,info)&&current.composer.hasDraft()){
   notice(T('أكمل المسودة الحالية أولاً.','Finish your current draft first.'));return;
  }
  closePanel();closeMenu();
  if(same(current,info)){
   if(incoming)current.composer.importDraft(incoming);
   if(current.meta?.manualUnread||items.some(row=>row.manualUnread&&same(chatOf(row),info)))void clearReminder(current).catch(fail);
   if(pivot)void jumpTo(current,pivot)?.catch(fail);
   return;
  }
  discardAnd(()=>{
   leave();
   const c=current={...info,holder:ctx.holder(),rows:[],byId:new Map(),seen:new Set(),pending:new Set(),ticket:0,follow:true};
   app.dataset.open='true';
   main.innerHTML=`<header class="sc-head">
    ${btn('back','back',T('كل المحادثات','All chats'))}
    <button type="button" class="sc-who" data-sc="info">${avatar(c.title,!!c.groupId)}
     <span class="sc-title"><b dir="auto">${E(c.title)}</b><small class="sc-activity"></small></span></button>
    ${btn('search','search',T('بحث في المحادثة','Search this chat'))}
    ${btn('more','chat-menu',T('خيارات المحادثة','Chat options'))}</header>
    <div class="sc-find" hidden><input type="search" maxlength="200" aria-label="${T('بحث في الرسائل','Search messages')}" placeholder="${T('بحث في الرسائل','Search messages')}"><small></small>
    ${btn('up','previous',T('النتيجة الأقدم','Older result'))}${btn('down','next-hit',T('النتيجة الأحدث','Newer result'))}${btn('x','end-search',T('إغلاق البحث','Close search'))}</div>
    <div class="sc-window">${wallpaper}<div class="sc-feed" tabindex="0" role="log" aria-label="${T('الرسائل','Messages')}" aria-live="off"></div>
    <button type="button" class="sc-jump" data-sc="bottom" aria-label="${T('آخر الرسائل','Latest messages')}" hidden>${I('down')}<span hidden></span></button></div>
    <div class="sc-compose"></div>`;
   c.feed=$('.sc-feed');c.jump=$('.sc-jump');c.find=$('.sc-find');c.hits=[];c.hit=0;
   c.composer=window.MoshStaffComposer.mount($('.sc-compose'),{
    submit:data=>submit(c,data),retry:input=>ctx.upload(input,c.holder),error:msg=>notice(msg),dropTarget:main,
    typing:()=>sendTyping(c,true),
    busy:on=>{if(!active(c))return;dialog.setAttribute('aria-busy',String(on));
     if(!on&&!c.composer?.hasDraft()){window.MoshUI19.markClean(dialog);const next=dialog._r19AfterSave;dialog._r19AfterSave=null;next?.();}
    },
    dirty:()=>{if(active(c))dialog._r19TrackDirty=!!c.composer?.hasDraft();}
   });
   c.resize=new ResizeObserver(()=>restore(c));c.resize.observe(c.feed);
   c.feed.onscroll=()=>{
    if(!active(c))return;
    c.follow=atEnd(c);c.anchor=c.follow?null:anchor(c);updateBottom(c);markVisible(c);
    if(c.loading||!c.rows.length)return;
    if(c.feed.scrollTop<70&&c.moreOld)void load(c,'older').catch(fail);
    else if(c.moreNew&&c.feed.scrollHeight-c.feed.scrollTop-c.feed.clientHeight<65)void load(c,'newer').catch(fail);
   };
   $('input',c.find).oninput=()=>scheduleSearch(c);
   $('input',c.find).onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();void moveHit(c,e.shiftKey?-1:1).catch(fail);}};
   window.MoshUI19.markClean(dialog);dialog._r19TrackDirty=false;
   if(incoming)c.composer.importDraft(incoming);
   if(!media.matches)c.composer.focus();
   renderList(hasMore);
   void load(c,pivot?'around':'initial',pivot).catch(e=>{if(active(c))fail(e);});
  });
 }


 function scheduleSearch(c){
  const term=$('input',c.find).value.trim();
  clearTimeout(c.searchTimer);
  c.term=term;c.hit=0;c.hits=[];c.pages=0;c.total=0;resultCount(c);
  if(term)c.searchTimer=setTimeout(()=>void moveHit(c,0).catch(fail),250);
 }
 function resultCount(c){
  $('small',c.find).textContent=c.hits.length?(c.hit+1)+' / '+c.total:c.term?'0':'';
  $('[data-sc=previous]',c.find).disabled=c.hit+1>=c.total;
  $('[data-sc=next-hit]',c.find).disabled=c.hit<=0;
 }
 async function moveHit(c,step){
  const q=c.term;
  if(!q||c.searching===q)return;
  const n=Math.max(0,c.hit+(c.hits.length?step:0));
  if(n>=c.hits.length&&(!c.pages||c.hits.length<c.total)){
   c.searching=q;
   try{
    const data=await request(query({...scope(c),q,page:c.pages+1}));
    if(!active(c)||q!==c.term)return;
    c.pages++;c.total=data.total;c.hits.push(...data.items.map(m=>m.id));
   }finally{if(c.searching===q)c.searching=null;}
  }
  if(c.hits[n]){c.hit=n;await jumpTo(c,c.hits[n]);}
  resultCount(c);
 }
 function closeMenu(){
  popup.hidden=true;popup.replaceChildren();
  if(optionsTarget?.isConnected)optionsTarget.setAttribute('aria-expanded','false');
  optionsTarget=null;menuThread=null;
 }
 function menu(b,options){
  if(optionsTarget===b){closeMenu();return;}
  closeMenu();optionsTarget=b;b.setAttribute('aria-expanded','true');
  popup.innerHTML=options.filter(Boolean).map(([icon,act,text])=>`<button type="button" data-sc="${act}">${label(icon,text)}</button>`).join('');
  popup.hidden=false;
  const pos=b.getBoundingClientRect(),a=app.getBoundingClientRect();
  const left=Math.min(a.width-popup.offsetWidth-8,Math.max(8,pos.left-a.left+pos.width/2-popup.offsetWidth/2));
  const above=pos.bottom+popup.offsetHeight+10>a.bottom;
  const top=Math.max(8,Math.min(a.height-popup.offsetHeight-8,above?pos.top-a.top-popup.offsetHeight-4:pos.bottom-a.top+4));
  popup.style.left=left+'px';popup.style.top=top+'px';$('button',popup)?.focus({preventScroll:true});
 }
 function threadMenu(b,row,header=false){
  const base=header?[['info','info',T('معلومات المحادثة','Chat info')],['search','search',T('البحث','Search')]]:[];
  const id=row?.latestMessageId||row?.id;
  const unread=row?.manualUnread||row?.unreadCount>0;
  if(id)base.push(
   row.pinned?['pin','unpin',T('إلغاء التثبيت','Unpin chat')]:['pin','pin',T('تثبيت المحادثة','Pin chat')],
   unread?['read','read',T('تحديد كمقروءة','Mark as read')]:['unread','unread',T('تحديد كغير مقروءة','Mark as unread')],
   row.archived?['archive','unarchive',T('إلغاء الأرشفة','Unarchive chat')]:['archive','archive',T('أرشفة المحادثة','Archive chat')]);
  if(header)base.push(['reload','refresh',T('تحديث','Refresh')],['x','close',T('إغلاق','Close')]);
  if(id)base.push(['trash','delete',T('حذف المحادثة عندي','Delete chat for me')]);
  menu(b,base);
  if(id&&!popup.hidden)menuThread={...(header?scope(current):chatOf(row)),id,title:header?current.title:chatOf(row).title,source:b};
 }
 function askDelete(thread){
  deleting=thread;
  const detail=T('رح تنحذف الرسائل السابقة في «','Previous messages in “')+thread.title+
   T('» من حسابك فقط. ما فيك تسترجعها، وبتضلّ عند باقي المشاركين.','” will be removed from your account only. You cannot undo this. Other participants keep their copies.');
  $('#sc-delete-detail',confirmation).textContent=detail+(thread.groupId?T(' رح تضلّ عضو بالمجموعة.',' You will stay in the group.'):'');
  confirmation.hidden=false;
  for(const el of app.children)if(el!==confirmation)el.inert=true;
  $('[data-sc=cancel-delete]',confirmation).focus();
 }
 function dismissDelete(){
  const thread=deleting;deleting=null;confirmation.hidden=true;
  for(const el of app.children)el.inert=false;
  if(thread?.source.isConnected)thread.source.focus({preventScroll:true});
  return thread;
 }
 const patchThread=(id,action)=>request('/chat-threads/'+encodeURIComponent(id),{method:'PATCH',body:{action}});
 async function clearReminder(c){
  const id=c.meta?.latestMessageId||c.rows.at(-1)?.id;
  if(!id||c.clearing||!active(c))return;
  c.clearing=true;
  try{
   // Opening a reminder is distinct from an explicit "mark all as read".
   // Only markVisible can issue automatic read receipts for actual messages.
   await patchThread(id,'clearUnread');
   if(!live())return;
   if(active(c))c.meta.manualUnread=false;
   void ctx.counts();await loadList();
  }finally{c.clearing=false;}
 }
 const messages={
  pin:T('تم تثبيت المحادثة','Chat pinned'),unpin:T('تم إلغاء التثبيت','Chat unpinned'),
  archive:T('نُقلت المحادثة إلى المؤرشفة','Chat archived'),unarchive:T('تم إلغاء الأرشفة','Chat unarchived'),
  read:T('حُدّدت المحادثة كمقروءة','Chat marked as read'),unread:T('حُدّدت المحادثة كغير مقروءة','Chat marked as unread'),
  delete:T('حُذفت المحادثة عندك فقط','Chat deleted for you')
 };
 function organize(thread,action){
  if(!thread||savingThread)return;
  const close=same(current,thread)&&['archive','unread','delete'].includes(action);
  const apply=async()=>{
   if(!live()||savingThread)return;
   savingThread=true;dialog.setAttribute('aria-busy','true');
   if(close)main.inert=true;
   ++listTicket;
   try{
    await patchThread(thread.id,action);
    if(!live())return;
    if(close&&same(current,thread)){
     leave();resetMain();window.MoshUI19.markClean(dialog);
    }
    if(action==='delete'||action==='archive'||action==='unarchive'||filter==='unread'&&action==='read'){
     items=items.filter(row=>!same(chatOf(row),thread));
    }
    if(same(current,thread)){
     const c=current;
     if(action==='read'){
      for(const entry of c.rows)if(!mine(entry,owner)&&entry.id<=thread.id){
       entry.read_at||=new Date().toISOString();c.seen.add(entry.id);c.pending.delete(entry.id);
      }
      c.boundary=c.rows.find(m=>!mine(m,owner)&&!m.read_at)?.id;draw(c,'patch');
     }
     void load(c,c.moreNew?'metadata':'sync').catch(fail);
    }
    notice(messages[action]);void ctx.counts();
    listPage=1;hasMore=false;renderList();
    if(action==='pin')list.scrollTop=0;
    await loadList().catch(()=>disconnected(true));
   }catch(e){
    if(!live())return;
    if(action==='pin'&&e.status===422)notice(T('يمكنك تثبيت ٥ محادثات فقط. ألغِ تثبيت إحداها أولاً.','You can pin up to 5 chats. Unpin one first.'));
    else fail(e);
    if(e.status===404)void refilter(filter).catch(fail);
   }finally{
    savingThread=false;
    if(live()){
     if(close)main.inert=false;
     dialog.setAttribute('aria-busy',String(!!current?.composer?.busy()));
     dialog._r19TrackDirty=!!current?.composer?.hasDraft();
    }
   }
  };
  if(close)discardAnd(()=>void apply().catch(fail));
  else return apply();
 }
 function messageMenu(b,id){
  const m=current?.byId.get(id);if(!m)return;
  actionId=id;
  menu(b,[['reply','reply',T('رد','Reply')],m.body&&['copy','copy',T('نسخ','Copy')],
   ['forward','forward',T('إعادة توجيه','Forward')],['star','star',m.starred?T('إلغاء التمييز','Unstar'):T('تمييز بنجمة','Star')],
   ['info','receipt',T('معلومات الرسالة','Message info')]]);
 }
 function closePanel(){
  if(inviteBusy)return;
  drawer.hidden=true;drawer.oninput=null;drawer.replaceChildren();drawerMode='';forwarding=null;groupHolder=null;
  if(current)markVisible(current);
 }
 function panel(title,content,mode){
  closeMenu();drawerMode=mode;
  drawer.innerHTML=`<header>${btn('x','end-panel',T('إغلاق','Close'))}<h3>${E(title)}</h3></header><div class="sc-panel-body">${content}</div>`;
  drawer.hidden=false;drawer.dataset.panel=mode;
  ($('input',drawer)||$('button',drawer))?.focus({preventScroll:true});
 }
 function receiveShare(payload){
  if(!live())return;
  if(payload.error||!ready){
   panel(T('المشاركة إلى موش','Share to MOSH'),
    `<p>${T('تعذّر استلام المشاركة. أعد المحاولة أو احفظ الملف وأرفقه في المحادثة. الحد 25 ميغابايت لكل ملف.','Could not receive the share. Try again or save the file and attach it in chat. Limit 25 MB per file.')}</p>`,'import-error');
   return;
  }
  if(!payload.clipboard)return people('import',payload);
  const hint=T('الصق هنا من اختصار موش','Paste here from the MOSH shortcut');
  panel(T('استقبال ملف PDF','Receive PDF'),
   `<p>${T('الصق ملفاً من اختصار موش على جهاز أبل، ثم اختر المحادثة.','Paste a PDF from the MOSH shortcut on your Apple device, then choose a chat.')}</p>
    ${plain('paste-pdf',T('لصق ملف PDF','Paste PDF'),'class="sc-primary"')}
    <input type="text" autocomplete="off" spellcheck="false" maxlength="0" aria-label="${hint}" placeholder="${hint}">
    <p role="status"></p>`,'clipboard');
  const entry=$('input',drawer),button=$('[data-sc=paste-pdf]',drawer),status=$('[role=status]',drawer);
  function paste(text){
   if(!live()||!entry.isConnected)return;
   const pdf=window.MoshShareReceiver?.decodePDF(text);
   if(pdf)return people('import',{files:[pdf],text:''});
   status.textContent=T('لم نجد ملف PDF صالحاً من اختصار موش. يمكنك أيضاً إرفاق الملف يدوياً.','No valid PDF from the shortcut. You can also attach the file manually.');
  }
  entry.onpaste=e=>{e.preventDefault();paste(e.clipboardData?.getData('text/plain'));};
  button.onclick=async()=>{
   button.disabled=true;
   try{paste(await navigator.clipboard.readText());}
   catch(_){
    if(!live()||!entry.isConnected)return;
    status.textContent=T('اضغط مطوّلاً في الحقل واختر «لصق».','Use Paste in the field above.');
    entry.focus();
   }finally{button.disabled=false;}
  };
  button.focus({preventScroll:true});
 }
 function people(mode='new',m){
  const group=mode==='create',forward=mode==='forward',incoming=mode==='import';
  const title=group?T('مجموعة جديدة','New group'):forward?T('إعادة توجيه إلى','Forward to'):incoming?T('اختر محادثة','Choose a chat'):T('محادثة جديدة','New chat');
  const targets=directory.map(p=>({id:p.id,name:p.name,department:p.department}));
  if(forward||incoming){
   const groups=new Map(items.filter(row=>row.groupId).map(row=>[row.groupId,row.subject]));
   for(const [id,name] of groups)targets.unshift({id,name,group:true});
  }
  groupHolder=ctx.holder();forwarding=forward?m:null;
  const summary=incoming?`<div class="sc-import">
   ${m.files.map(f=>`<div>${I('file',19)}<bdi>${E(f.name)}</bdi><small dir="ltr">${window.MoshAttachmentTray.size(f.size)}</small></div>`).join('')}
   ${m.text?`<p dir="auto">${E(m.text.slice(0,170))}${m.text.length>170?'…':''}</p>`:''}
   <p>${T('رح تظهر مسودة لتراجعها قبل الإرسال.','Review the draft before sending.')}</p></div>`:'';
  const entries=targets.map(p=>{
   const content=avatar(p.name,p.group)+`<span class="sc-title"><b>${E(p.name)}</b><small>${E(p.group?T('مجموعة','Group'):p.department)}</small></span>`;
   return group?`<label class="sc-item">${content}<input type="checkbox" value="${E(p.id)}"></label>`:
    `<button type="button" data-sc="${forward?'send-forward':incoming?'import-to':'person'}" ${attr(p.id)} data-group="${!!p.group}" class="sc-item">${content}</button>`;
  }).join('');
  panel(title,`${group?`<input type="text" maxlength="150" name="groupName" autocomplete="off" aria-label="${T('اسم المجموعة','Group name')}" placeholder="${T('اسم المجموعة','Group name')}">`:''}
   ${summary}<input type="search" placeholder="${T('بحث عن موظف','Find a colleague')}" aria-label="${T('بحث عن موظف','Find a colleague')}">
   ${mode==='new'?plain('create',T('إنشاء مجموعة','New group'),'class="sc-primary"'):''}
   ${group?plain('start-group',T('إنشاء المجموعة','Create group'),'class="sc-primary" disabled'):''}
   <div class="sc-people">${entries}</div><p class="sc-empty" ${targets.length?'hidden':''}>${T('لا توجد نتائج','No results')}</p>`,mode);
  $('input[type=search]',drawer).oninput=e=>{
   const term=e.target.value.trim().toLowerCase(),rows=all('.sc-item',drawer);
   rows.forEach(row=>row.hidden=!row.textContent.toLowerCase().includes(term));
   $('.sc-empty',drawer).hidden=rows.some(row=>!row.hidden);
  };
  if(incoming){
   // Bind the payload only to the open picker. Dismissing it releases the files.
   $('.sc-people',drawer).onclick=e=>{
    const choice=e.target.closest('[data-sc=import-to]');
    if(!choice||!live()||savingThread||current?.composer?.busy())return;
    e.stopPropagation();
    const id=choice.dataset.key,isGroup=choice.dataset.group==='true';
    const to=targets.find(p=>String(p.id)===id&&!!p.group===isGroup);
    if(to)openThread(isGroup?{groupId:id,title:to.name}:{peer:id,title:to.name,department:to.department},null,m);
   };
  }
  if(group){
   const sync=()=>{
    const n=all(':checked',drawer).length,b=$('[data-sc=start-group]',drawer);
    b.textContent=T('إنشاء المجموعة','Create group')+' · '+n+'/50';
    b.disabled=n<2||n>50||!$('[name=groupName]',drawer).value.trim();
   };
   drawer.oninput=sync;
   sync();
  }
 }
 async function deliver(b){
  if(inviteBusy||!groupHolder)return;
  const create=drawerMode==='create';
  const recipientIds=create?all('input:checked',drawer).map(x=>x.value):[b.dataset.key];
  const payload=create?{name:$('[name=groupName]',drawer).value.trim(),recipientIds}:
   {kind:'chat',...(b.dataset.group==='true'?{groupId:b.dataset.key}:{recipientIds}),body:forwarding.body,
    attachmentKeys:forwarding.attachments.map(f=>f.key)};
  inviteBusy=true;dialog.setAttribute('aria-busy','true');
  let result;
  try{result=await ctx.send(groupHolder,payload,create?'/chat-groups':'/messages');}
  finally{inviteBusy=false;if(live())dialog.setAttribute('aria-busy','false');}
  if(!live())return;
  closePanel();void loadList().catch(fail);
  if(create)openThread({groupId:result.groupId,title:result.subject});
  else{notice(T('تمت إعادة التوجيه','Message forwarded'));if(same(current,chatOf(result)))void load(current,'sync').catch(fail);}
 }
 function details(c){
  const members=c.meta?.members||[];
  const files=c.rows.flatMap(m=>(m.attachments||[]).map((f,i)=>({m,f,i})));
  const content=`<div class="sc-profile">${avatar(c.title,!!c.groupId)}<strong>${E(c.title)}</strong><small>${E(c.department||'')}</small></div>
   ${c.groupId?`<h4>${T('الأعضاء','Members')} · ${members.length}</h4>`+members.map(p=>`<p>${E(p.name)} ${p.id===c.meta.adminId?' · '+T('منشئ المجموعة','Creator'):''}</p>`).join(''):''}
   <h4>${T('مرفقات الرسائل المحمّلة','Files in loaded messages')} · ${files.length}</h4>
   ${files.reverse().map(({m,f,i})=>`<button class="sc-file-item" type="button" data-sc="preview" ${attr(m.id)} data-file="${i}">${label('file',f.name)}</button>`).join('')}
   <p>${policy}</p>`;
  panel(T('معلومات المحادثة','Chat info'),content,'info');
 }
 function messageInfo(m){
  const meta=raw=>dateParts(raw).date+' · '+dateParts(raw).time;
  const people=mine(m,owner)?(m.recipients||[]).map(p=>{
   const read=m.readBy?.[p.id];
   return `<div class="sc-detail">${avatar(p.name)}<span>${E(p.name)}<small>${read?T('تمت القراءة','Read')+' · '+meta(read):T('لم تُقرأ بعد','Not read yet')}</small></span></div>`;
  }).join(''):'';
  panel(T('معلومات الرسالة','Message info'),`<h4>${E(m.sender_name)}</h4><p>${E(excerpt(m).slice(0,200))}</p><small>${T('الإرسال','Sent')} · ${meta(m.created_at)}</small>${people}`,'info');
 }
 async function act(b){
  if(!live()||b.disabled||inviteBusy||savingThread||current?.composer?.busy())return;
  const {sc:a,key}=b.dataset,c=current,m=c?.byId.get(actionId);
  if(deleting){
   if(a==='confirm-delete')return organize(dismissDelete(),'delete');
   if(a==='cancel-delete')dismissDelete();
   return;
  }
  if(popup.contains(b)){
   const thread=menuThread;closeMenu();
   if(thread&&Object.hasOwn(messages,a))return a==='delete'?askDelete(thread):organize(thread,a);
  }
  if(Object.hasOwn(labels,a))return refilter(a);
  switch(a){
   case 'archived':return refilter(filter==='archived'?'all':'archived');
   case 'row-menu':{const row=items.find(m=>m.id===key);if(row)threadMenu(b,row);return;}
   case 'thread':{const row=items.find(m=>m.id===key);if(row)openThread(chatOf(row),filter==='starred'?key:null);return;}
   case 'new':return people();
   case 'create':return people('create');
   case 'start-group':case 'send-forward':return deliver(b);
   case 'person':{const p=person(key);if(p)openThread({peer:key,title:p.name,department:p.department});return;}
   case 'next':return loadList(true);
   case 'refresh':return init().then(()=>c&&load(c,'sync'));
   case 'policy':return panel(T('خصوصية المحادثة','Chat privacy'),`<p>${policy}</p>`,'info');
   case 'close':return window.MoshUI19.close(dialog.id);
   case 'end-panel':return closePanel();
   case 'mail':return ctx.open('mail');
   case 'oversight':return ctx.open('chat',true);
   case 'import-pdf':return receiveShare({clipboard:true});
   case 'list-menu':return menu(b,[['users','create',T('إنشاء مجموعة','New group')],['clip','import-pdf',T('لصق PDF من اختصار أبل','Paste PDF from Apple Shortcuts')],['mail','mail',T('البريد الإلكتروني','Mail')],['reload','refresh',T('تحديث','Refresh')],['info','policy',T('خصوصية المحادثة','Chat privacy')],canOversee&&['read','oversight',T('رقابة التواصل','Oversight')]]);
  }
  if(!c)return;
  switch(a){
   case 'back':return discardAnd(()=>{leave();resetMain();renderList(hasMore);window.MoshUI19.markClean(dialog);});
   case 'chat-menu':{
    const row=items.find(m=>same(chatOf(m),c));
    return threadMenu(b,row||c.meta,true);
   }
   case 'info':return details(c);
   case 'bottom':return bottom(c);
   case 'jump':return jumpTo(c,key);
   case 'search':c.find.hidden=false;resultCount(c);$('input',c.find).focus();return;
   case 'previous':return moveHit(c,1);
   case 'next-hit':return moveHit(c,-1);
   case 'end-search':clearTimeout(c.searchTimer);c.term='';c.find.hidden=true;c.composer.focus();return;
   case 'message':return messageMenu(b,key);
   case 'reply':if(m)c.composer.reply(m);return;
   case 'copy':if(m){await navigator.clipboard.writeText(m.body);notice(T('تم النسخ','Copied'));}return;
   case 'receipt':if(m)messageInfo(m);return;
   case 'forward':if(m)people('forward',m);return;
   case 'star':
    if(!m)return;
    await request('/messages/'+encodeURIComponent(m.id),{method:'PATCH',body:{starred:!m.starred}});
    if(!active(c))return;
    m.starred=!m.starred;c.byId.set(m.id,m);draw(c,'patch');return loadList();
   case 'play':case 'preview':case 'download':case 'share-file':{
    const files=c.byId.get(key)?.attachments||[],file=files[Number(b.dataset.file)];
    if(!file)return;
    if(a==='play')return playVoice(c,b,file);
    if(a==='share-file')return window.MoshSharePanel.open(dialog,[file],()=>active(c)&&
     c.byId.get(key)?.attachments?.some(f=>f.key===file.key&&!f.deletedAt));
    if(a==='download')return window.MoshPreview.download(file.key);
    return window.MoshPreview.open(file,files);
   }
  }
 }
 app.onclick=e=>{
  const b=e.target.closest('[data-sc]');
  if(b?.dataset.sc==='thread'&&b===heldThread){heldThread=null;e.preventDefault();return;}
  if(!popup.contains(e.target)&&b!==optionsTarget)closeMenu();
  if(!drawer.hidden&&!drawer.contains(e.target)){closePanel();return;}
  if(b)void act(b).catch(fail);
 };
 app.oncontextmenu=e=>{
  const control=e.target.closest('.sc-row')?.querySelector('[data-sc=row-menu]');
  if(control){
   e.preventDefault();
   if(optionsTarget!==control)void act(control).catch(fail);
   return;
  }
  const row=e.target.closest('[data-msg]');
  if(row&&!e.target.closest('a,input')&&!window.getSelection()?.toString()){
   e.preventDefault();messageMenu($('.sc-meta',row),row.dataset.msg);
  }
 };
 let press,heldThread;
 app.onpointerdown=e=>{
  heldThread=null;
  const item=e.target.closest('[data-sc=thread]'),control=item?.closest('.sc-row')?.querySelector('[data-sc=row-menu]');
  if(control&&e.pointerType!=='mouse'){
   press={item,x:e.clientX,y:e.clientY,timer:setTimeout(()=>{
    press=null;heldThread=item;
    if(control.isConnected&&optionsTarget!==control)void act(control).catch(fail);
   },520)};
   return;
  }
  const row=e.target.closest('[data-msg]');
  if(!row||e.pointerType==='mouse'||e.target.closest('a,input,button'))return;
  press={row,x:e.clientX,y:e.clientY,timer:setTimeout(()=>{press=null;messageMenu($('.sc-meta',row),row.dataset.msg);},520)};
 };
 app.onpointermove=e=>{
  if(!press)return;
  if(Math.hypot(e.clientX-press.x,e.clientY-press.y)>10)clearTimeout(press.timer);
 };
 app.onpointerup=e=>{
  if(!press)return;
  const {row,x,y,timer}=press;clearTimeout(timer);press=null;
  if(row&&Math.abs(e.clientX-x)>64&&Math.abs(e.clientY-y)<34){
   const m=current?.byId.get(row.dataset.msg);if(m)current.composer.reply(m);
  }
 };
 app.onpointercancel=()=>{clearTimeout(press?.timer);press=null;};
 app.addEventListener('scroll',e=>{if(!popup.contains(e.target)&&!popup.hidden)closeMenu();},true);
 app.addEventListener('load',e=>{if(current&&e.target.matches?.('.sc-document img'))restore(current);},true);
 const readAfterFocus=()=>{if(current&&live()&&!document.hidden)markVisible(current);};
 document.addEventListener('visibilitychange',readAfterFocus,{signal:signal.signal});
 window.addEventListener('focus',readAfterFocus,{signal:signal.signal});
 const adjust=()=>{
  if(!live())return;
  const v=window.visualViewport;
  if(v&&media.matches){
   dialog.style.setProperty('--sc-height',v.height+'px');
   dialog.style.setProperty('--sc-top',v.offsetTop+'px');
  }else{dialog.style.removeProperty('--sc-height');dialog.style.removeProperty('--sc-top');}
 };
 window.visualViewport?.addEventListener('resize',adjust,{signal:signal.signal});
 window.visualViewport?.addEventListener('scroll',adjust,{signal:signal.signal});adjust();
 const escape=()=>{
  if(deleting){dismissDelete();return true;}
  if(!popup.hidden){const source=optionsTarget;closeMenu();source?.focus({preventScroll:true});return true;}
  if(!drawer.hidden){closePanel();return true;}
  if(current?.composer.cancel())return true;
  if(current&&!current.find.hidden){current.find.hidden=true;return true;}
  return false;
 };
 dialog.addEventListener('mosh:staff-escape',e=>{if(escape())e.preventDefault();},{signal:signal.signal});
 function destroy(){
  signal.abort();leave();clearTimeout(listTimer);clearTimeout(noticeTimer);clearTimeout(press?.timer);
  dialog.style.removeProperty('--sc-top');dialog.style.removeProperty('--sc-height');app.replaceChildren();
 }
 return {init,refresh,destroy,receiveShare};
}
window.MoshStaffChat=Object.freeze({mount});
})();
