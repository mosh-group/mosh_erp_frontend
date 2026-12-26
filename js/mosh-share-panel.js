/* Share only the selected file bytes. The operating system owns app and contact selection. */
(() => {
 'use strict';
 let dismiss;
 const account=()=>window.MoshApi?.user?.id;
 function open(parent,attachments,stillValid,onShared){
  const api=window.MoshStaffShare,owner=account();
  if(!owner||!api||!parent?.isConnected||!attachments?.length||!stillValid())return;
  dismiss?.();
  const english=document.documentElement.lang.startsWith('en');
  const t=(ar,en)=>english?en:ar;
  const files=Array.from(attachments);
  const dialog=document.createElement('dialog');
  dialog.className='mosh-file-share';
  if(onShared)dialog.dataset.taskShare='';
  dialog.dir=english?'ltr':'rtl';
  dialog._r19OpenedOrder=Number.MAX_SAFE_INTEGER;
  dialog.setAttribute('aria-labelledby','mosh-share-title');
  function make(tag,text,host=dialog){
   const el=document.createElement(tag);
   if(text)el.textContent=text;
   host.append(el);
   return el;
  }
  const button=(host,text,click)=>{
   const b=make('button',text,host);
   b.type='button';b.onclick=click;
   return b;
  };
  const title=make('h2',t('مشاركة عبر واتساب','Share via WhatsApp'));
  title.id='mosh-share-title';
  make('p',t('راجع الملفات قبل مشاركتها خارج موش.','Review the files before sharing outside MOSH.'));
  const list=make('ol'),rows=[];
  const status=make('p');status.setAttribute('role','status');
  const actions=make('footer');
  const pending=new AbortController();
  let prepared=[],ended=false,watch;
  const valid=()=>!ended&&dialog.isConnected&&dialog.open&&account()===owner&&stillValid();
  function close(){
   if(ended)return;
   ended=true;clearInterval(watch);pending.abort();prepared=[];
   if(dismiss===close)dismiss=null;
   if(dialog.open)dialog.close();
   dialog.remove();
  }
  function manual(message){
   send.hidden=true;
   status.textContent=message+' '+t('نزّل الملفات وأرفقها في واتساب.','Download the files and attach them in WhatsApp.');
   const link=make('a',t('فتح واتساب ويب ↗','Open WhatsApp Web ↗'),actions);
   link.href='https://web.whatsapp.com/';link.target='_blank';link.rel='noopener noreferrer';
  }
  async function share(index){
   if(!valid())return close();
   const single=Number.isInteger(index);
   const selected=single?[prepared[index]]:prepared;
   if(!selected.length)return;
   const controls=Array.from(dialog.querySelectorAll('button'));
   try{
    // Keep user activation. No network request between the click and share().
    const result=api.share(selected);
    controls.forEach(b=>b.disabled=true);
    await result;
    if(!valid())return close();
    if(!single){close();onShared?.();return;}
    status.textContent=t('يمكنك الآن اختيار ملف آخر.','You can now choose another file.');
   }catch(e){
    if(!valid())return close();
    if(e.name!=='AbortError')status.textContent=t('تعذّرت المشاركة. جرّب عدداً أقل أو نزّل الملفات وأرفقها في واتساب.','Sharing failed. Try fewer files or download them and attach in WhatsApp.');
   }finally{controls.forEach(b=>b.disabled=false);}
  }
  button(actions,t('إغلاق','Close'),close);
  const send=button(actions,t('فتح قائمة المشاركة','Open share sheet'),()=>share());
  send.dataset.shareSend='';send.hidden=true;
  files.forEach((file,i)=>{
   const row=make('li',null,list);
   const name=make('bdi',file.name,row);
   rows.push({row,name});
   const download=button(row,t('تنزيل','Download'),async()=>{
    if(!valid())return close();
    download.disabled=true;
    try{await window.MoshPreview.download(file.attachmentKey||file.key);}
    catch(_){if(valid())status.textContent=t('تعذّر تنزيل الملف.','Download failed.');}
    finally{download.disabled=false;}
   });
   download.setAttribute('aria-label',download.textContent+' '+file.name);
  });
  dialog.addEventListener('close',close);
  dialog.addEventListener('click',e=>e.stopPropagation());
  dialog.addEventListener('keydown',e=>e.stopPropagation());
  dismiss=close;
  parent.append(dialog);
  dialog.showModal();
  watch=setInterval(()=>{if(!valid())close();},500);
  if(!api.supported())return manual(t('المشاركة المباشرة غير متاحة في هذا المتصفح.','Direct sharing is unavailable in this browser.'));
  if(files.length>api.MAX_FILES)return manual(t('حدّد 20 ملفاً على الأكثر.','Select at most 20 files.'));
  status.textContent=t('جارٍ تجهيز الملفات…','Preparing files…');
  api.prepareAll(files,pending.signal).then(result=>{
   if(!valid())return close();
   prepared=result;
   rows.forEach(({name},i)=>{name.textContent=prepared[i].name;});
   if(api.canShare(prepared)){
    send.hidden=false;
    status.textContent=t('اختَر واتساب من قائمة الجهاز، ثم حدّد المستلم وأكّد الإرسال في واتساب.','Choose WhatsApp in the share sheet, then select the recipient and confirm in WhatsApp.');
   }else{
    let some=false;
    rows.forEach(({row},i)=>{
     if(files.length>1&&api.canShare([prepared[i]])){
      some=true;
      button(row,t('مشاركة','Share'),()=>share(i));
     }
    });
    manual(some?t('لا يقبل الجهاز المجموعة كاملة. يمكنك مشاركة الملفات المدعومة كلّاً على حدة أو تنزيلها.','This device cannot share the entire selection. You can share supported files individually.'):
     t('الجهاز لا يدعم مشاركة هذه الملفات مباشرة.','This device cannot share these files directly.'));
   }
  }).catch(e=>{
   if(!valid()||e.name==='InvalidStateError')return close();
   manual(e.name==='QuotaExceededError'?t('الحد الإجمالي 100 ميغابايت.','The total limit is 100 MB.'):
    t('تعذّر تجهيز كل الملفات للمشاركة.','Unable to prepare all the files.'));
  });
 }
 for(const event of ['mosh:login-complete','mosh:logout-complete','mosh:session-expired','mosh:account-changed'])
  document.addEventListener(event,()=>dismiss?.());
 window.addEventListener('pagehide',()=>dismiss?.());
 window.MoshSharePanel=Object.freeze({open});
})();
