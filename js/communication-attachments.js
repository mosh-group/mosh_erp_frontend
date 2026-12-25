/* Each selection belongs to one conversation or mail draft. No network requests
 * for local files until Send / Save draft. Retrying never sends a message. */
(()=>{
'use strict';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const size=bytes=>bytes>=1048576?(bytes/1048576).toFixed(1)+' MB':bytes>=1024?Math.ceil(bytes/1024)+' KB':bytes+' B';
const extension=name=>name.split('.').pop().toUpperCase().slice(0,5);
const mediaType=file=>file?.type?.split('/')[0];
function ordinal(rows,row){
 const same=rows.filter(r=>r.name===row.name);
 return same.length>1?(same.indexOf(row)+1)+' / '+same.length:'';
}
function badge(name){
 const ext=extension(name);
 const kind=/^(PDF|PPTX?)$/.test(ext)?'red':/^(XLSX?|CSV)$/.test(ext)?'green':/^(ZIP|RAR|7Z)$/.test(ext)?'gold':'blue';
 return '<span aria-hidden="true" class="ca-type ca-'+kind+'">'+esc(ext)+'</span>';
}
function mount(tray,opts){
 const en=document.documentElement.lang.startsWith('en'),t=(ar,english)=>en?english:ar;
 const rows=[],entries=new Map();
 const saved=()=>rows.filter(r=>!r.file).map(r=>r.key);
 const failed=()=>rows.some(r=>r.phase==='failed');
 const files=()=>rows.filter(r=>r.file).map(r=>r.file);
 let dead=false;
 function renderState(row){
  const el=row.el;
  if(!el||dead)return;
  const {phase,percent=0}=row;
  const labels={
   ready:t('جاهز','Ready'),saved:t('محفوظ','Saved'),hashing:t('تجهيز','Preparing'),
   uploading:t('رفع','Uploading')+' '+percent+'%',rate_limit:t('بانتظار المحاولة','Waiting to retry'),
   verifying:t('تأكيد الرفع','Verifying'),stored:t('تم الرفع','Uploaded'),failed:t('تعذّر الرفع','Upload failed')
  };
  el.dataset.state=phase;
  const status=el.querySelector('.ca-state');
  status.textContent=labels[phase]||labels.ready;
  const retry=el.querySelector('[data-ca=retry]');
  retry.hidden=phase!=='failed';
  const reason=el.querySelector('.ca-reason');
  reason.hidden=phase!=='failed';
  reason.textContent=phase==='failed'?row.reason:'';
  const bar=el.querySelector('progress');
  bar.hidden=!['uploading','verifying','rate_limit','hashing'].includes(phase);
  bar.value=phase==='hashing'?0:percent;
 }
 function card(row,index){
  const {file,name}=row;
  const el=document.createElement('div');
  el.className='ca-card'+(opts.chat?' scc-card':'');
  row.el=el;
  const type=mediaType(file);
  let preview=badge(name),player='';
  if(['image','audio','video'].includes(type)&&URL.createObjectURL){
   if(!row.url)row.url=URL.createObjectURL(file);
   const src=esc(row.url);
   if(type==='image')preview='<img src="'+src+'" alt="">';
   else player='<'+type+' src="'+src+'" preload="metadata" controls playsinline></'+type+'>';
  }
  const number=ordinal(rows,row);
  const tag=number?'<small class="ca-index" dir="ltr">'+number+'</small>':'';
  const label=name+(number?' ('+number+')':'');
  const remove=t('إزالة ','Remove ')+label,again=t('إعادة رفع ','Retry upload of ')+label;
  el.innerHTML=preview+'<div class="ca-info"><div class="ca-heading"><bdi title="'+esc(name)+'">'+esc(name)+'</bdi>'+tag+
   '</div><div class="ca-meta">'+(row.size!=null?'<bdi dir="ltr">'+size(row.size)+'</bdi>':'')+
   '<span class="ca-state"></span></div><progress max="100" aria-label="'+esc(label)+'" hidden></progress></div>'+
   '<button type="button" data-ca="retry" data-index="'+index+'" aria-label="'+esc(again)+'" hidden>'+t('إعادة المحاولة','Retry')+'</button>'+
   '<button type="button" data-ca="remove" data-index="'+index+'" aria-label="'+esc(remove)+'" title="'+esc(remove)+'"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="2" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button>'+
   '<small class="ca-reason" hidden></small>'+player;
  renderState(row);
  return el;
 }
 function draw(){
  tray.hidden=!rows.length;
  tray.replaceChildren(...rows.map(card));
 }
 function remove(index){
  if(dead||opts.locked()||!rows[index])return;
  const [row]=rows.splice(index,1);
  if(row.url)URL.revokeObjectURL(row.url);
  if(row.file)entries.delete(row.file);
  draw();opts.changed(true);
 }
 function stage(list){
  if(dead||opts.locked())return;
  for(const file of Array.from(list||[])){
   const error=!file.size||file.size>25*1024*1024?t('اختر ملفاً غير فارغ بحجم يصل إلى 25 ميغابايت.','Choose a non-empty file up to 25 MB.'):
    rows.length>=20?t('يمكن إرفاق 20 ملفاً في الرسالة.','Up to 20 files per message.'):
    entries.has(file)?t('هذا الملف مرفق مسبقاً.','This file is already attached.'):
    !/\.(jpe?g|png|webp|gif|heic|heif|bmp|tiff?|mp4|mov|m4v|webm|avi|mkv|mpe?g|3gp|mp3|wav|m4a|aac|ogg|flac|pdf|txt|csv|rtf|docx?|xlsx?|pptx?|zip|rar|7z|psd|ai|eps|indd|dwg|dxf)$/i.test(file.name)?t('صيغة الملف غير مدعومة.','Unsupported file type.'):'';
   if(error){opts.error(file.name+' — '+error);continue;}
   // Separate File objects can have the same name, size and modification time.
   const row={file,name:file.name,size:file.size,key:'COMM-'+crypto.randomUUID(),phase:'ready',percent:0};
   entries.set(file,row);rows.push(row);
  }
  draw();opts.changed();
 }
 function input(only){
  return {files:only?[only]:files(),entries,progress(file,{phase,percent,reason}){
   const row=entries.get(file);
   if(!row||dead)return;
   const was=row.phase;
   row.phase=phase;row.percent=percent||0;row.reason=reason||'';
   renderState(row);
   if((phase==='failed'||(phase==='hashing'&&phase!==was))&&row.el){
    const el=row.el;
    if(el.offsetTop<tray.scrollTop||el.offsetTop+el.offsetHeight>tray.scrollTop+tray.clientHeight)tray.scrollTop=el.offsetTop;
   }
  }};
 }
 function clear(){
  rows.forEach(row=>{if(row.url)URL.revokeObjectURL(row.url);});
  rows.length=0;entries.clear();tray.replaceChildren();tray.hidden=true;
 }
 tray.addEventListener('click',e=>{
  const btn=e.target.closest('[data-ca]');
  if(!btn||dead||opts.locked()||btn.disabled)return;
  const index=Number(btn.dataset.index),row=rows[index];
  if(btn.dataset.ca==='remove')remove(index);
  if(btn.dataset.ca==='retry'&&row?.phase==='failed')void opts.retry(input(row.file));
 });
 for(const key of opts.saved||[]){
  rows.push({key,name:t('مرفق محفوظ','Saved attachment')+' '+(rows.length+1),phase:'saved'});
 }
 draw();
 // Metadata is optional. A delayed response may not put a removed file back.
 if(rows.length)void (async()=>{
  for(const row of rows.slice()){
   if(dead)return;
   try{
    const meta=await opts.metadata(row.key);
    if(dead||!rows.includes(row)||!meta?.name)continue;
    row.name=meta.name;row.size=meta.size;
   }catch{if(dead)return;}
  }
  if(!dead)draw();
 })();
 return {files,saved,failed,stage,remove,input,clear,count:()=>rows.length,
  signature:()=>rows.map(r=>r.key).join('|'),destroy(){dead=true;clear();}};
}
window.MoshAttachmentTray=Object.freeze({mount,ordinal,size});
})();
