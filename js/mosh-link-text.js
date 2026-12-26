/* Render plain text as web links and inert network cards. Never fetch a network path. */
(function(root, factory){
 'use strict';
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.MoshLinkText=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function href(value){
  if(/[\\\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(value))return '';
  try{
   const url=new URL(/^www\./i.test(value)?'https://'+value:value);
   return ['http:','https:'].includes(url.protocol)&&url.hostname&&!url.username&&!url.password?url.href:'';
  }catch(_){return '';}
 }
 function trimEnd(value){
  let end=value.length;
  const count=(s,c)=>s.split(c).length-1;
  while(end){
   const c=value[end-1],part=value.slice(0,end);
   if(/[.,!?;:،؛؟。！？，…]/u.test(c)||
    (c===')'&&count(part,')')>count(part,'('))||
    (c===']'&&count(part,']')>count(part,'['))||
    (c==='}'&&count(part,'}')>count(part,'{')))end--;
   else break;
  }
  return value.slice(0,end);
 }
 function webHtml(value,formatPlain=escape){
  const source=String(value??'');
  const pattern=/(^|[\s(\[{<«“‘،؛؟])((?:https?:\/\/|www\.)[^\s<>"'«»“”‘’\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]+)/giu;
  let out='',last=0;
  for(const match of source.matchAll(pattern)){
   const start=match.index+match[1].length,raw=trimEnd(match[2]),url=href(raw);
   if(!url)continue;
   out+=formatPlain(source.slice(last,start));
   out+='<a class="mosh-autolink" href="'+escape(url)+'" target="_blank" rel="noopener noreferrer" dir="ltr">'+escape(raw)+'</a>';
   last=start+raw.length;
  }
  return out+formatPlain(source.slice(last));
 }
 // Both desktop helpers receive the same validated UNC representation.
 function uncPath(value){
  const path=String(value??'').replace(/\\$/,'');
  if(path.length>2048||!path.startsWith('\\\\'))return '';
  const parts=path.slice(2).split('\\');
  if(parts.length<2||!(/^[a-z0-9][a-z0-9.-]{0,252}$/i.test(parts[0]))||parts[0].endsWith('.')||parts[0].includes('..')||parts[1].endsWith('$'))return '';
  if(parts.slice(1).some(p=>!p||p==='.'||p==='..'||/[. ]$/.test(p)||/[\x00-\x1f\x7f-\x9f\u2028-\u202e\u2066-\u2069\uD800-\uDFFF<>:"/|?*]/u.test(p)||/^(?:CON|PRN|AUX|NUL|COM[1-9¹²³]|LPT[1-9¹²³])(?:\.|$)/i.test(p)))return '';
  return path;
 }
 function networkPath(value){
  const raw=String(value??'');
  if(!/^smb:\/\//i.test(raw))return uncPath(raw);
  // Check the original segments before any URL normalization can hide traversal.
  if(raw.length>18440||/[\\?#]/.test(raw))return '';
  const [host,...segments]=raw.slice(6).replace(/\/$/,'').split('/');
  if(!segments.length||segments.includes(''))return '';
  try{
   const decoded=segments.map(decodeURIComponent);
   if(decoded.some(part=>/[\\/]/.test(part)))return '';
   return uncPath('\\\\'+host+'\\'+decoded.join('\\'));
  }catch(_){return '';}
 }
 function smbPath(value){
  const path=networkPath(value);
  return path?'smb://'+path.slice(2).split('\\').map(encodeURIComponent).join('/'):'';
 }
 function desktopPlatform(nav){
  const platform=nav?.userAgentData?.platform||nav?.platform||'';
  if(nav?.userAgentData?.mobile||/iPhone|iPad|iPod|Android/i.test(nav?.userAgent||''))return '';
  if(/^win/i.test(platform))return 'win';
  if(/^mac/i.test(platform)&&!(nav.maxTouchPoints>1))return 'mac';
  return '';
 }
 // A filename extension is a UI hint only. The desktop app checks the actual type.
 function looksFile(raw,path){
  const name=path.slice(path.lastIndexOf('\\')+1);
  return !/[\\/]$/.test(raw)&&path.slice(2).split('\\').length>2&&/\.[^\s.\\]{1,16}$/u.test(name);
 }
 function displayPath(raw,path){
  if(!/^smb:\/\//i.test(raw))return escape(raw);
  // Keep Arabic legible while preserving literal percent signs and URL delimiters.
  const segments=path.slice(2).split('\\').map(value=>
   '<bdi dir="auto">'+escape(value.replace(/%/g,'%25').replace(/#/g,'%23'))+'</bdi>');
  return 'smb://'+segments.join('/')+(raw.endsWith('/')?'/':'');
 }
 function networkCard(raw,path){
  const name=path.slice(path.lastIndexOf('\\')+1);
  const en=typeof document!=='undefined'&&document.documentElement.lang==='en';
  const label=(ar,english)=>en?english:ar;
  const file=looksFile(raw,path);
  const btn=(action,ar,english)=>'<button type="button" data-mosh-network-action="'+action+'">'+label(ar,english)+'</button>';
  const openButton=file?btn('file','فتح الملف','Open file')+btn('parent',mac?'فتح مجلد الملف في Finder':'فتح مجلد الملف',mac?'Show in Finder':'Open containing folder'):btn('open',mac?'فتح المجلد في Finder':'فتح المجلد',mac?'Open in Finder':'Open folder');
  return '<span class="mosh-network-card" data-mosh-record data-mosh-network-path="'+escape(path)+'">'+
   '<span class="mosh-network-heading"><span class="mosh-network-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor"><path d="'+(file?'M5 2h9l5 5v15H5z':'M3 5h7l2 3h9v11H3z')+'"/></svg></span><span class="mosh-network-title"><b dir="auto">'+escape(name)+'</b><small>'+(file?label('ملف · شبكة الشركة','Network file'):label('مجلد مشترك · شبكة الشركة','Shared network folder'))+'</small></span></span>'+
   '<span class="mosh-network-path" dir="ltr">'+displayPath(raw,path)+'</span>'+
   '<span class="mosh-network-actions">'+openButton+btn('copy',mac?'نسخ رابط SMB':'نسخ المسار',mac?'Copy SMB link':'Copy path')+'</span>'+
   '<span class="mosh-network-status" role="status"></span></span>';
 }
 function html(value,formatPlain=escape){
  const source=String(value??'');
  // Paths containing spaces are interpreted as one path through the end of
  // the line (or closing quote). Put adjacent prose on its own line or in quotes.
  const pattern=/(^|[\s"«“])((?:\\\\|smb:\/\/)[^\r\n"»”]+?)(?=$|[\r\n"»”]|[ \t](?:\\\\|smb:\/\/|https?:\/\/|www\.))/gimu;
  let out='',last=0;
  for(const match of source.matchAll(pattern)){
   const start=match.index+match[1].length,raw=match[2].replace(/[ \t]+$/,''),path=networkPath(raw);
   if(!path)continue;
   out+=webHtml(source.slice(last,start),formatPlain)+networkCard(raw,path);
   last=start+raw.length;
  }
  return out+webHtml(source.slice(last),formatPlain);
 }
 function networkUri(path,action='open'){
  const safe=networkPath(path);
  if(!safe||!['open','parent','file'].includes(action))return '';
  const bytes=new TextEncoder().encode(safe);
  let binary='';for(const b of bytes)binary+=String.fromCharCode(b);
  return 'mosh-network:'+action+'/'+btoa(binary).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
 }
 // A registered desktop protocol cannot be reliably detected by a web page.
 // Remember only the user's explicit choice, not an inferred installation result.
 const mac=desktopPlatform(globalThis.navigator)==='mac';
 const setupKey=mac?'mosh.networkLink.mac.setupAcknowledged.v1':'mosh.networkLink.setupAcknowledged.v2';
 let acknowledged=false;
 function setupAcknowledged(){
  if(acknowledged)return true;
  try{return localStorage.getItem(setupKey)==='yes';}catch(_){return false;}
 }
 function acknowledgeSetup(){
  acknowledged=true;
  try{localStorage.setItem(setupKey,'yes');}catch(_){}
 }
 function setupHelp(status,first,requestedAction){
  const en=document.documentElement.lang==='en',label=(ar,english)=>en?english:ar;
  const message=document.createElement('span');
  message.className='mosh-network-help-message';
  if(mac){
   message.textContent=first
    ?label('لفتح الروابط على الماك، اطلب من مسؤول الـ IT تثبيت MOSH Network Link وتحديد المجلدات المسموحة.','Ask IT to install MOSH Network Link for macOS and approve your shared folders.')
    :label('إذا لم يفتح الرابط، تحقّق من اتصالك بشبكة الشركة ومن تثبيت الأداة على الماك.','If the link did not open, check the company network and the Mac app installation.');
  }else{
   message.textContent=first?label('أول استخدام؟ حمّل الأداة وبلّغ مسؤول الـ IT ليثبّت أحدث نسخة على جهازك.','First time? Download the tool and ask IT to install the latest version on your computer.'):label('إذا لم يفتح الملف أو المجلد، حمّل أحدث نسخة وبلّغ مسؤول الـ IT ليثبّتها أو يفحصها.','If the file or folder did not open, download the latest tool and ask IT to install or check it.');
  }
  const actions=document.createElement('span');actions.className='mosh-network-help-actions';
  const pack=mac?globalThis.MoshNetworkMacDownload:globalThis.MoshNetworkDownload;
  const expected=mac?'MOSH-Network-Link-macOS-IT.zip':'MOSH-Network-Link-IT.zip';
  if(pack?.name===expected&&typeof pack.href==='string'&&/^data:application\/zip;base64,[A-Za-z0-9+/=]+$/.test(pack.href)){
   const a=document.createElement('a');a.className='mosh-network-download';a.dataset.moshNetworkDownload='1';a.href=pack.href;a.download=pack.name;
   a.textContent=mac?label('تحميل أداة الماك (ZIP)','Download for macOS (ZIP)'):label('تحميل الأداة (ZIP)','Download tool (ZIP)');actions.append(a);
  }else{
   const unavailable=document.createElement('small');unavailable.textContent=label('اطلب الحزمة من مسؤول الـ IT.','Ask IT for the installer package.');actions.append(unavailable);
  }
  if(first){
   const b=document.createElement('button');b.type='button';b.dataset.moshNetworkAction='installed';b.dataset.moshNetworkRequestedAction=requestedAction;
   b.textContent=label('أحدث نسخة مثبتة عندي · متابعة','Latest version installed · Continue');actions.append(b);
  }
  status.replaceChildren(message,actions);
 }
 if(typeof document!=='undefined')document.addEventListener('click',async event=>{
  const download=event.target.closest?.('a[data-mosh-network-download]');
  if(download?.closest('.mosh-network-card')){event.stopPropagation();return;}
  const button=event.target.closest?.('button[data-mosh-network-action]');
  const card=button?.closest('.mosh-network-card[data-mosh-network-path]');
  if(!card)return;
  event.preventDefault();event.stopPropagation();
  if(!event.isTrusted)return;
  const path=uncPath(card.dataset.moshNetworkPath),status=card.querySelector('.mosh-network-status');
  const en=document.documentElement.lang==='en',say=(ar,english)=>{status.textContent=en?english:ar;};
  if(!path){say('مسار غير صالح','Invalid path');return;}
  if(button.dataset.moshNetworkAction==='copy'){
   const copyPath=mac?smbPath(path):path;
   try{await navigator.clipboard.writeText(copyPath);say(mac?'تم نسخ رابط SMB':'تم نسخ المسار',mac?'SMB link copied':'Path copied');}
   catch(_){
    say('حدّد المسار وانسخه يدوياً','Select and copy the path manually');
    const manual=document.createElement('span');manual.dir='ltr';manual.className='mosh-network-path';
    manual.textContent=copyPath;status.append(manual);
   }
   return;
  }
  const action=button.dataset.moshNetworkAction;
  const requestedAction=action==='installed'?button.dataset.moshNetworkRequestedAction:action;
  if(!['open','parent','file'].includes(requestedAction))return;
  if(!desktopPlatform(navigator)){
   say('الفتح متاح على الماك وويندوز. يمكنك نسخ المسار على هذا الجهاز.','Open on macOS or Windows, or copy the path on this device.');return;
  }
  // No automatic launch, install, or download; all three require user interaction.
  if(action!=='installed'&&!setupAcknowledged()){setupHelp(status,true,requestedAction);return;}
  if(action==='installed')acknowledgeSetup();
  setupHelp(status,false,requestedAction);
  try{window.location.href=networkUri(path,requestedAction);}catch(_){/* keep the visible IT help and download */}
 },true);
 const renderedValues=new WeakMap();
 function set(node,value){
  if(!node)return;
  const source=String(value??'');
  const previous=renderedValues.get(node);
  if(previous?.source===source&&(node.textContent===source||previous.cards&&node.querySelector('.mosh-network-card')))return;
  node.innerHTML=html(source);
  renderedValues.set(node,{source,cards:!!node.querySelector('.mosh-network-card')});
 }
 return Object.freeze({html,set,uncPath,networkPath,smbPath,desktopPlatform,networkUri,looksFile});
});
