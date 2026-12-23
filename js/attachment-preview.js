// The file service remains the authority for both metadata and content.
(() => {
 'use strict';
 const api=window.MoshApi;
 const label=(ar,en)=>window.MoshLanguage?.locale()==='en-GB'?en:ar;
 const element=(tag,text,cls)=>{
  const el=document.createElement(tag);
  if(text!=null)el.textContent=text;
  if(cls)el.className=cls;
  return el;
 };
 const button=(text,action)=>{
  const b=element('button',text);
  b.type='button'; b.onclick=action; return b;
 };
 const size=n=>{
  if(!Number.isFinite(n))return '';
  const i=Math.min(3,Math.floor(Math.log(Math.max(n,1))/Math.log(1024)));
  return (n/1024**i).toFixed(i?1:0)+' '+['B','KB','MB','GB'][i];
 };
 const path=key=>'/files/'+encodeURIComponent(key);
 const url=key=>new URL((api.baseUrl||window.API_BASE_URL).replace(/\/$/,'')+path(key)+'/content',location.href).href;
 const keyOf=f=>typeof f==='string'?f:f?.attachmentKey||f?.key||f?.storageKey||f?.fileKey;
 function fillLink(link,src,name){
  link.href=src; if(src.startsWith('blob:'))link.download=name||'attachment'; link.rel='noopener noreferrer';
 }
 async function download(key){
  const owner=api.user?.id,meta=await api.request(path(key),{cache:'no-store'});
  if(!owner||api.user?.id!==owner)return;
  const link=element('a');
  fillLink(link,url(key)+'?download=1',meta.name);
  document.body.append(link);link.click();link.remove();
 }
 let active;
 function close(){active?.close();}
 for(const event of ['mosh:login-complete','mosh:logout-complete','mosh:session-expired','mosh:account-changed'])document.addEventListener(event,close);
 window.addEventListener('pagehide',close);
 function open(file,group=[]){
  const owner=api.user?.id;
  if(!owner||(!keyOf(file)&&!(file?.blob instanceof Blob)))return;
  close();
  const key=keyOf(file);
  const items=key?[...new Set([...group.filter(x=>!x?.deletedAt).map(keyOf).filter(Boolean),key])]:[file];
  let index=key?items.indexOf(key):0, controller,urls=[];
  const dialog=element('dialog',null,'mosh-preview');
  dialog.dir=label('rtl','ltr');
  dialog.setAttribute('aria-labelledby','mosh-preview-name');
  dialog.setAttribute('data-mosh-record','');
  const title=element('bdi'),info=element('bdi'),head=element('header'),titleBox=element('div');
  title.id='mosh-preview-name';info.dir='ltr';
  titleBox.append(title,info);
  const exit=button('×',close);
  exit.setAttribute('aria-label',label('إغلاق','Close'));exit.autofocus=true;
  const full=button('⛶',()=>{dialog.classList.toggle('mp-wide');tools.querySelectorAll('button')[1]?.click();});
  full.setAttribute('aria-label',label('ملء الشاشة','Fullscreen'));
  head.append(titleBox,full,exit);
  const stage=element('section'),content=element('div',null,'mp-content'),tools=element('div',null,'mp-tools');
  stage.append(content,tools);
  const footer=element('footer'),counter=element('bdi'),save=element('a',label('تحميل الأصل','Download original'));
  if(items.length>1)footer.append(button(label('السابق','Previous'),()=>move(-1)),counter,button(label('التالي','Next'),()=>move(1)));
  footer.append(save);dialog.append(head,stage,footer);
  const release=()=>{
   controller?.abort();
   for(const node of content.querySelectorAll('audio,video')){node.pause();node.removeAttribute('src');node.load();}
   content.replaceChildren();tools.replaceChildren();
   urls.forEach(s=>URL.revokeObjectURL(s));urls=[];
  };
  const dispose=()=>{
   if(!dialog.isConnected)return;
   if(active===dialog)active=null;
   release();dialog.remove();
  };
  dialog.addEventListener('close',dispose,{once:true});
  dialog.addEventListener('click',e=>{if(e.target===dialog)close();});
  dialog.addEventListener('keydown',e=>{
   if(e.key==='Escape'){e.stopPropagation();return;}
   if(items.length<2||e.target.matches('video,audio,select,input')||!['ArrowRight','ArrowLeft'].includes(e.key))return;
   e.preventDefault();e.stopPropagation();
   move((e.key==='ArrowRight')===(dialog.dir==='rtl')?-1:1);
  });
  document.body.append(dialog);active=dialog;dialog.showModal();
  function move(delta){index=(index+delta+items.length)%items.length;void show();}
  function objectURL(blob){const src=URL.createObjectURL(blob);urls.push(src);return src;}
  async function show(){
   release();
   controller=new AbortController();
   const {signal}=controller;
   const current=()=>!signal.aborted&&dialog.open&&owner===api.user?.id;
   const message=text=>{content.replaceChildren(element('p',text,'mp-message'));tools.replaceChildren();};
   const failed=()=>{if(current())message(label('تعذّرت المعاينة. يمكنك تحميل الملف الأصلي.','Preview unavailable. You can download the original.'));};
   const item=items[index],remote=typeof item==='string';
   counter.textContent=(index+1)+' / '+items.length;counter.dir='ltr';
   title.textContent=label('معاينة المرفق','Attachment preview');info.textContent='';
   save.removeAttribute('href');save.hidden=true;
   message(label('جارٍ تحضير المعاينة…','Preparing preview…'));
   try{
    const options={signal,cache:'no-store'};
    const meta=remote?await api.request(path(item),options):item;
    if(!current())return;
    const name=meta.name||'attachment',ext=name.split('.').pop().toLowerCase();
    const mime=(meta.mime||meta.type||meta.blob?.type||'').split(';')[0].toLowerCase();
    const length=Number(meta.size??meta.blob?.size);
    title.textContent=name;title.title=name;
    info.textContent=[size(length),mime||ext].filter(Boolean).join(' · ');
    const source=remote?url(item):objectURL(meta.blob);
    fillLink(save,remote?source+'?download=1':source,name);save.hidden=false;
    const media=/^(video|audio)\//.test(mime)?mime.split('/')[0]:
     /^(mp4|mov|m4v|webm|ogv|avi|mkv)$/.test(ext)?'video':/^(mp3|wav|ogg|m4a|flac|aac|opus)$/.test(ext)?'audio':'';
    if(media){
     const player=element(media);player.controls=true; player.preload='metadata';player.playsInline=true;
     player.onerror=failed;
     player.src=remote?source+'?preview=1':source;
     const speed=element('select');
     speed.setAttribute('aria-label',label('سرعة التشغيل','Playback speed'));
     for(const value of [0.5,0.75,1,1.25,1.5,2])speed.add(new Option(value+'×',value,value===1,value===1));
     speed.onchange=()=>player.playbackRate=Number(speed.value);
     content.replaceChildren(player);tools.append(label('سرعة التشغيل','Playback speed'),speed);return;
    }
    const image=/^image\/(png|jpeg|webp|gif|bmp|avif|svg\+xml|heic|tiff|x-icon)/.test(mime)||/^(jpe?g|gif|png|bmp|webp|avif|svg|ico|heic|tiff?)$/.test(ext);
    const pdf=mime==='application/pdf'||ext==='pdf';
    if(!image&&!pdf&&!MoshDocumentPreview.supports(ext,mime)){
     message(label('لا تتوفر معاينة لهذا النوع من الملفات.','No preview for this file type.'));return;
    }
    if(length>(image||pdf?100:40)*1024*1024){
     message(label('حجم الملف يتجاوز حد المعاينة داخل المتصفح.','This file exceeds the browser preview limit.'));return;
    }
    let blob=remote?await api.request(path(item)+'/content',{...options,binary:true,timeoutMs:120000}):meta.blob;
    if(!current())return;
    if(!image&&!pdf){
     const result=await MoshDocumentPreview.read(blob,ext,signal,label);
     if(!current())return;
     if(result instanceof Node){content.replaceChildren(result);return;}
     blob=result;
    }
    if(pdf||blob.type==='application/pdf'){
     if(!(await blob.slice(0,1024).text()).includes('%PDF-'))throw Error();
     if(!current())return;
     const frame=element('iframe');frame.title=name;
     frame.src=objectURL(blob.slice(0,blob.size,'application/pdf'));
     content.replaceChildren(frame);return;
    }
    const img=element('img');img.alt=name;img.onerror=failed;img.src=objectURL(blob);
    content.replaceChildren(img);
    let scale=1;
    const set=n=>{
     scale=Math.max(.25,Math.min(5,n));
     img.style.width=Math.round(Math.min(img.naturalWidth,content.clientWidth,content.clientHeight*img.naturalWidth/img.naturalHeight)*scale)+'px';
     reset.textContent=Math.round(scale*100)+'%';
    };
    const reset=button('100%',()=>set(1));
    img.onload=()=>{
     if(!current())return;
     tools.append(button('−',()=>set(scale/1.25)),reset,button('+',()=>set(scale*1.25)));
     set(1);
    };
    img.ondblclick=()=>set(scale===1?2:1);
   }catch{
    if(!current())return;
    if(save.hidden)message(label('تعذّر الوصول للمرفق. تحقّق من الاتصال وصلاحية العرض.','Cannot access the file. Check your connection and permissions.'));
    else failed();
   }
  }
  void show();
  return dialog;
 }
 function actions(file,cls='btn',showName=true){
  const key=keyOf(file);
  if(!key||file.deletedAt)return '';
  const row=element('span',null,'mp-file-actions');
  if(showName&&file.name)row.append(element('bdi',file.name));
  const view=element('button',label('معاينة','Preview'),cls);
  const save=element('button',label('تحميل الأصل','Download original'),cls);
  view.type=save.type='button';
  view.dataset.mpOpen=save.dataset.mpDownload=key;
  row.append(view,save);
  return row.outerHTML;
 }
 document.addEventListener('click',async e=>{
  const b=e.target.closest?.('[data-mp-open],[data-mp-download]');
  if(!b||b.disabled)return;
  e.preventDefault();
  if(b.dataset.mpOpen){
   const area=b.closest('[data-mp-group],.support-attachments,.c09-attachments,.r19-hr-file-list');
   open(b.dataset.mpOpen,area?Array.from(area.querySelectorAll('[data-mp-open]'),x=>x.dataset.mpOpen):[]);
  }else{
   b.disabled=true;
   try{await download(b.dataset.mpDownload);}
   catch(error){window.MoshUI19?.toast(error.message,true);}
   finally{b.disabled=false;}
  }
 });
 window.MoshPreview={open,download,close,actions};
})();
