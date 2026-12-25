/* Per-thread message composer. Text, staged media and recording streams never leave this
 * instance until the user explicitly sends a message. */
(() => {
'use strict';
const maxFiles = 20, maxBytes = 25 * 1024 * 1024, maxText = 20000;
const icons = {
 plus:'M12 4v16M4 12h16',emoji:'M22 12a10 10 0 1 0-20 0 10 10 0 0 0 20 0ZM8 14c2 4 6 4 8 0M8.5 9v.5m7-.5v.5',
 send:'M21 3 2 12l19 9-3-9ZM18 12H2',mic:'M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0ZM5 10v1a7 7 0 0 0 14 0v-1M12 18v4',
 close:'M6 6l12 12M18 6 6 18',pause:'M8 5v14M16 5v14',resume:'m7 4 12 8-12 8Z',stop:'M5 5h14v14H5Z',
 document:'M5 2h9l5 5v15H5ZM14 2v6h5M9 12h6M9 16h6',
 photo:'M3 4h18v16H3Zm0 13 5-5 5 5 4-4 4 4M16 9a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z',
 camera:'M3 7h4l2-3h6l2 3h4v13H3Zm13 6a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
 trash:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15m-6 4v7'
};
const categories = [
 ['وجوه','Faces','😀 😃 😄 😁 😆 😅 😂 🤣 😊 😇 🙂 🙃 😉 😌 😍 🥰 😘 😋 😎 🤓 🥳 😏 😔 😢 🥺 😭 😓 🤔 🤫 🤐 🤨 😐 😴 😬 😮 😱 😡 🤯 🫡'],
 ['إشارات','Gestures','👍 👎 👌 🤌 🤝 👏 🙌 🫶 🙏 ✌️ 🤞 👋 🤙 ✋ 💪 ☝️ 👆 👇 👉 👈 🫵 ✍️ 👀 👂 🧠 🥷 👩‍💻 👨‍💻 👩‍🎨 👨‍🎨 🧑‍💼'],
 ['رموز','Symbols','❤️ 🧡 💛 💚 💙 💜 🤍 🖤 💔 💕 💯 💥 💫 ✨ ⭐ 🌟 🔥 🎉 🎊 ✅ ☑️ ❌ ⚠️ ⏳ 🚫 ❓ ❗ 🔴 🟢 🔵 🟡 🟠 🟣 🔜 🔝'],
 ['العمل','Work','💬 💭 🗨️ 📍 📌 📎 📐 📝 ✏️ ✒️ 📅 📊 📈 📉 📁 📂 📄 ✉️ 📩 🖨️ 📱 💻 💡 📷 🎥 🎤 🎧 🎯 🏆 🚀 🕒 💼 🏢 🛠️'],
 ['طبيعة','Nature','🌷 🌹 🌺 🌼 💐 🌻 🌸 🪴 🌿 🌵 🌴 🍀 🌍 ☀️ ⛅ 🌧️ ❄️ 🌈 🌙 ⚡ 🐱 🐶 🐣 🦋 🐝 ☕ 🍵 🍫 🍰 🎂 🍕 🍔 🍉 🍓']
];
const esc = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function icon(id) {
 return `<svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[id]}"/></svg>`;
}
function attachmentIssue(files,file) {
 if(!file.size||file.size>maxBytes)return ['اختر ملفاً غير فارغ بحجم يصل إلى 25 ميغابايت.','Choose a non-empty file up to 25 MB.'];
 if(files.length>=maxFiles)return ['يمكن إرفاق 20 ملفاً في الرسالة.','Up to 20 files per message.'];
 if(files.some(f=>f.name===file.name&&f.size===file.size&&f.lastModified===file.lastModified))return ['هذا الملف مرفق مسبقاً.','This file is already attached.'];
 if(!/\.(jpe?g|png|webp|gif|heic|heif|bmp|tiff?|mp4|mov|m4v|webm|avi|mkv|mpe?g|3gp|mp3|wav|m4a|aac|ogg|flac|pdf|txt|csv|rtf|docx?|xlsx?|pptx?|zip|rar|7z|psd|ai|eps|indd|dwg|dxf)$/i.test(file.name))return ['صيغة الملف غير مدعومة.','Unsupported file type.'];
}
function voiceFormat(type) {
 if(/^audio\/mp4/i.test(type))return 'm4a';
 if(/^audio\/ogg/i.test(type))return 'ogg';
 return 'webm';
}
function duration(ms) {
 const seconds=Math.floor(ms/1000);
 return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
}
function mount(host,opts) {
 const en=document.documentElement.lang.startsWith('en'),t=(ar,english)=>en?english:ar;
 const btn=(name,ar,english,image=name,attrs='',label='')=>{
  const text=esc(t(ar,english));
  return `<button type="button" data-scc="${name}" title="${text}" aria-label="${text}" ${attrs}>${image?icon(image):''}${label}</button>`;
 };
 const cancelButton=btn('close','إغلاق','Close');
 const prompt=t('اكتب رسالة','Type a message');
 host.innerHTML=`<div class="scc" dir="${en?'ltr':'rtl'}">
  <div class="scc-pop" hidden></div>
  <div class="scc-quote" hidden><div><strong></strong><span dir="auto"></span></div>${btn('unquote','إلغاء','Cancel','close')}</div>
  <input type="hidden" data-scc-dirty>
  <div class="scc-stage" aria-live="polite" hidden></div>
  <div class="scc-record" hidden></div>
  <div class="scc-bar"><div class="scc-field">
   ${btn('plus','إرفاق','Attach','plus','aria-expanded="false"')}
   <textarea data-scc-entry dir="auto" rows="1" maxlength="${maxText}" placeholder="${prompt}" aria-label="${prompt}" autocomplete="off"></textarea>
   ${btn('emoji','رموز تعبيرية','Emoji','emoji','aria-expanded="false"')}
  </div>
  ${btn('mic','تسجيل مقطع صوتي','Record audio','mic','class="scc-main"')}
  ${btn('send','إرسال','Send','send','class="scc-main" hidden')}
  </div>
  <input type="file" data-scc-file="document" multiple hidden>
  <input type="file" data-scc-file="photo" multiple accept="image/*,video/*" hidden>
  <input type="file" data-scc-file="camera" accept="image/*" capture="environment" hidden>
  <input type="file" data-scc-file="audio" accept="audio/*" hidden>
 </div>`;
 const root=host.firstElementChild, $=selector=>root.querySelector(selector);
 const entry=$('[data-scc-entry]'),pop=$('.scc-pop'),bar=$('.scc-bar'),record=$('.scc-record'),tray=$('.scc-stage'),quote=$('.scc-quote');
 const plus=$('[data-scc=plus]'),emoji=$('[data-scc=emoji]'),mic=$('[data-scc=mic]'),send=$('[data-scc=send]');
 const drop=opts.dropTarget||host.parentElement||host;
 let files=[],reply=null,isBusy=false,dead=false,voice=null,which='';
 const urls=new Map();
 const notify=(ar,english)=>{if(!dead)opts.error?.(t(ar,english));};
 const live=()=>!dead&&!isBusy;
 const focus=()=>{if(live()&&!voice)entry.focus({preventScroll:true});};
 const hasDraft=()=>!!(entry.value||files.length||reply||voice);
 function changed() {
  // The shared dialog guard compares form values. File inputs are deliberately
  // cleared after selection, so include staged content without storing its data.
  $('[data-scc-dirty]').value=(voice||files.length||reply)?'1':'';
  opts.dirty?.();
 }
 function update() {
  entry.style.height='0px';
  entry.style.height=Math.max(24,entry.scrollHeight)+'px';
  const ready=!!(entry.value.trim()||files.length);
  mic.hidden=ready;send.hidden=!ready;
  entry.placeholder=files.length?t('أضف تعليقاً','Add a caption'):prompt;
  entry.dir=/\p{Letter}/u.test(entry.value)?'auto':en?'ltr':'rtl';
 }
 function insert(text) {
  if(!live()||voice)return;
  const start=entry.selectionStart,end=entry.selectionEnd;
  if(entry.value.length+text.length-(end-start)>maxText)return notify('النص طويل جداً.','Text is too long.');
  entry.setRangeText(text,start,end,'end');
  update();changed();opts.typing?.();
 }
 function renderQuote() {
  quote.hidden=!reply;
  quote.querySelector('strong').textContent=reply?.sender_name||t('رد','Reply');
  quote.querySelector('span').textContent=reply?.body?.slice(0,160)||reply?.attachments?.[0]?.name||'';
 }
 function clearQuote() {
  reply=null;renderQuote();changed();
 }
 function quoteMessage(row) {
  if(!live()||voice||!row?.id)return;
  closePopup();
  reply=row;
  renderQuote();update();changed();focus();
 }
 function renderFiles() {
  tray.hidden=!files.length;
  for(const [file,url] of urls)if(!files.includes(file)){URL.revokeObjectURL(url);urls.delete(file);}
  tray.replaceChildren();
  files.forEach((file,i)=>{
   const card=document.createElement('div');
   card.className='scc-card';
   const type=file.type.split('/')[0];
   let preview=icon('document');
   if(['image','audio','video'].includes(type)&&URL.createObjectURL){
    if(!urls.has(file))urls.set(file,URL.createObjectURL(file));
    const src=esc(urls.get(file));
    preview=type==='image'?`<img src="${src}" alt="">`:`<${type} src="${src}" preload="metadata" controls playsinline></${type}>`;
   }
   card.innerHTML=preview+`<span dir="auto">${esc(file.name)}</span>`+btn('remove','إزالة '+file.name,'Remove '+file.name,'close',`data-index="${i}"`);
   tray.append(card);
  });
  update();changed();
 }
 function stage(list) {
  if(!live()||voice)return;
  for(const file of Array.from(list||[])){
   const issue=attachmentIssue(files,file);
   if(issue){notify(...issue);continue;}
   files.push(file);
  }
  renderFiles();
 }
 function setBusy(on) {
  isBusy=on;
  root.setAttribute('aria-busy',String(on));
  for(const el of root.querySelectorAll('button,input,textarea'))el.disabled=on;
  opts.busy?.(on);
 }
 async function submit() {
  if(!live()||voice)return;
  const data={body:entry.value,files:files.slice(),replyTo:reply?.id};
  if(!data.body.trim()&&!data.files.length)return notify('اكتب رسالة أولاً.','Enter a message first.');
  setBusy(true);
  try{
   const ok=await opts.submit(data);
   if(dead||ok===false)return;
   closePopup();
   files=[];entry.value='';reply=null;renderQuote();renderFiles();
  }catch(e){if(!dead)opts.error?.(e?.message||t('تعذّر الإرسال.','Unable to send.'));}
  finally{if(!dead){setBusy(false);if(!window.matchMedia?.('(pointer: coarse)').matches)focus();}}
 }
 function release(stream) {stream?.getTracks().forEach(track=>track.stop());}
 function closePopup() {
  which='';
  pop.hidden=true;pop.replaceChildren();pop.className='scc-pop';
  plus.setAttribute('aria-expanded','false');emoji.setAttribute('aria-expanded','false');
 }
 function show(name,content) {
  closePopup();
  which=name;pop.classList.add('scc-'+name);
  pop.innerHTML=content;pop.hidden=false;
  if(name==='emoji')emoji.setAttribute('aria-expanded','true');
  else plus.setAttribute('aria-expanded','true');
 }
 function attachments() {
  function item(id,ar,english){return btn(id,ar,english,id,'',t(ar,english));}
  show('attachments',item('document','مستند','Document')+item('photo','صور وفيديو','Photos & videos')+
    (window.matchMedia?.('(pointer: coarse)').matches?item('camera','الكاميرا','Camera'):''));
 }
 function emojis(i=0) {
  const category=categories[i];
  show('emoji',`<div class="scc-tabs">${categories.map(([ar,en,data],n)=>btn('tab',ar,en,'',`data-index="${n}" aria-pressed="${n===i}"`,data.split(' ')[0])).join('')}${cancelButton}</div>
   <div class="scc-emojis">${category[2].split(' ').map(char=>btn('insert',char,char,'','',char)).join('')}</div>`);
 }
 function pick(key) {
  closePopup();
  $('[data-scc-file="'+key+'"]').click();
 }
 function discardVoice() {
  if(!voice)return;
  const v=voice;
  voice=null;
  clearInterval(v.timer);
  if(v.recorder&&v.recorder.state!=='inactive')v.recorder.stop();
  release(v.stream);
  bar.hidden=false;record.hidden=true;record.replaceChildren();
  if(!dead){update();changed();}
 }
 function finishVoice() {
  if(voice?.recorder?.state==='inactive')return;
  voice?.recorder?.stop();
 }
 function pauseVoice() {
  const v=voice;
  if(!v?.recorder)return;
  if(v.recorder.state==='recording'){
   v.recorder.pause();v.elapsed+=Date.now()-v.started;
   record.querySelector('[data-scc=pause]').hidden=true;
   record.querySelector('[data-scc=resume]').hidden=false;
   record.classList.add('scc-paused');
  }else if(v.recorder.state==='paused'){
   v.recorder.resume();v.started=Date.now();
   record.querySelector('[data-scc=pause]').hidden=false;
   record.querySelector('[data-scc=resume]').hidden=true;
   record.classList.remove('scc-paused');
  }
 }
 async function startVoice() {
  if(voice||!live())return;
  if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder)return pick('audio');
  closePopup();
  const v={chunks:[],elapsed:0,bytes:0};
  voice=v;bar.hidden=true;record.hidden=false;record.classList.remove('scc-paused');
  const discard=btn('discard','إلغاء التسجيل','Discard recording','trash');
  record.innerHTML=discard+`<span>${t('بانتظار إذن الميكروفون…','Waiting for microphone…')}</span>`;
  changed();
  const fail=()=>{
   if(voice!==v)return;
   discardVoice();
   notify('تعذّر التسجيل. تحقق من إذن الميكروفون أو أرفق ملفاً صوتياً.','Cannot record. Check microphone permissions or attach audio.');
  };
  try{
   const stream=await navigator.mediaDevices.getUserMedia({audio:true,video:false});
   if(voice!==v){release(stream);return;}
   v.stream=stream;
   const mime=['audio/webm;codecs=opus','audio/mp4','audio/ogg;codecs=opus','audio/webm'].find(type=>MediaRecorder.isTypeSupported?.(type));
   const recorder=new MediaRecorder(stream,mime?{mimeType:mime}:{});
   v.recorder=recorder;
   recorder.onerror=fail;
   recorder.ondataavailable=event=>{
    if(voice!==v||!event.data?.size)return;
    v.chunks.push(event.data);v.bytes+=event.data.size;
    if(v.bytes>maxBytes-128*1024)finishVoice();
   };
   recorder.onstop=()=>{
    if(voice!==v)return;
    const mimeType=recorder.mimeType||v.chunks[0]?.type||'audio/webm';
    const file=new File(v.chunks,'voice-'+Date.now()+'.'+voiceFormat(mimeType),{type:mimeType});
    discardVoice();
    if(file.size)stage([file]);
    else notify('التسجيل فارغ. حاول مرة أخرى.','The recording was empty. Try again.');
   };
   v.started=Date.now();recorder.start(1000);
   record.innerHTML=discard+'<i></i><time dir="ltr">0:00</time><span></span>'+
    btn('pause','إيقاف مؤقت','Pause recording')+btn('resume','متابعة التسجيل','Resume recording','resume','hidden')+
    btn('stop','إنهاء التسجيل والمراجعة','Stop and review','stop','class="scc-main"');
   v.timer=setInterval(()=>{
    if(voice!==v||recorder.state!=='recording')return;
    const ms=v.elapsed+Date.now()-v.started;
    record.querySelector('time').textContent=duration(ms);
    if(ms>=15*60*1000)finishVoice();
   },250);
  }catch{fail();}
 }
 function click(event) {
  const button=event.target.closest('[data-scc]');
  if(!live()||!button||button.disabled)return;
  const action=button.dataset.scc;
  if(action==='emoji'||action==='plus'){
   if(which===(action==='emoji'?'emoji':'attachments'))closePopup();
   else if(action==='emoji')emojis();else attachments();
  }else if(action==='tab')emojis(Number(button.dataset.index));
  else if(action==='insert')insert(button.textContent);
  else if(action==='close'){closePopup();focus();}
  else if(['photo','document','camera'].includes(action))pick(action);
  else if(action==='remove'){files.splice(Number(button.dataset.index),1);renderFiles();}
  else if(action==='mic')void startVoice();
  else if(action==='discard')discardVoice();
  else if(action==='pause'||action==='resume')pauseVoice();
  else if(action==='stop')finishVoice();
  else if(action==='unquote'){clearQuote();focus();}
  else if(action==='send')void submit();
 }
 function cancel() {
  if(!live())return false;
  if(which){closePopup();return true;}
  if(voice){discardVoice();return true;}
  if(reply){clearQuote();return true;}
  return false;
 }
 function key(event) {
  if(event.isComposing||event.keyCode===229)return;
  if(event.key==='Escape'&&cancel()){event.stopPropagation();event.preventDefault();return;}
  if(event.target!==entry||!live())return;
  if(event.key==='Enter'){
   if(event.shiftKey||event.altKey||(!event.metaKey&&!event.ctrlKey&&window.matchMedia?.('(pointer: coarse)').matches))return;
   event.preventDefault();
   if(!event.repeat)void submit();
  }
 }
 function outside(event) {
  if(which&&!pop.contains(event.target)&&!plus.contains(event.target)&&!emoji.contains(event.target))closePopup();
 }
 function drag(event) {
  if(!Array.from(event.dataTransfer?.types||[]).includes('Files'))return;
  event.preventDefault();
  if(event.type==='drop')stage(event.dataTransfer.files);
 }
 function abandonStream() {
  discardVoice();closePopup();
 }
 root.addEventListener('click',click);
 root.addEventListener('keydown',key);
 root.addEventListener('change',e=>{
  if(!e.target.hasAttribute('data-scc-file'))return;
  stage(e.target.files);e.target.value='';
 });
 entry.addEventListener('input',()=>{update();changed();if(entry.value.trim())opts.typing?.();});
 entry.addEventListener('paste',e=>{
  if(e.clipboardData?.files?.length){e.preventDefault();stage(e.clipboardData.files);}
 });
 drop.addEventListener('dragover',drag);
 drop.addEventListener('drop',drag);
 document.addEventListener('pointerdown',outside,true);
 window.addEventListener('pagehide',abandonStream);
 update();
 function destroy() {
  if(dead)return;
  dead=true;discardVoice();
  for(const url of urls.values())URL.revokeObjectURL(url);
  urls.clear();files=[];reply=null;entry.value='';
  document.removeEventListener('pointerdown',outside,true);
  window.removeEventListener('pagehide',abandonStream);
  drop.removeEventListener('dragover',drag);
  drop.removeEventListener('drop',drag);
  root.remove();
 }
 return {focus,stage,insert,hasDraft,busy:()=>isBusy,destroy,cancel,reply:quoteMessage};
}
window.MoshStaffComposer=Object.freeze({mount});
})();
