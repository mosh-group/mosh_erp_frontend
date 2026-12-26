// Prepare through the signed-in file service. Only a separate user action may open the share sheet.
(() => {
 'use strict';
 const MAX_FILES=20,MAX_BYTES=100*1024*1024;
 // The first MIME is the share type. The remaining ones cover common server
 // aliases, including WebM voice recordings detected as video by fileinfo.
 const formats=new Map();
 function register(extensions,types,signature){
  const mimes=types.split(' ');
  const format={mime:mimes[0],types:mimes,signature};
  for(const ext of extensions.split(' '))formats.set(ext,format);
 }
 const starts=prefix=>text=>text.startsWith(prefix);
 const riff=tag=>text=>text.startsWith('RIFF')&&text.slice(8,12)===tag;
 const isImageBrand=text=>/^(heic|heix|heim|heis|hevc|hevx|hevm|hevs|mif1|msf1|avif|avis)$/.test(text.slice(8,12));
 const mp4=text=>text.slice(4,8)==='ftyp'&&!isImageBrand(text);
 const ebml=starts('\x1a\x45\xdf\xa3');
 register('pdf','application/pdf',text=>/^%PDF-\d\.\d/.test(text));
 register('jpg jpeg jpe','image/jpeg image/jpg image/pjpeg',starts('\xff\xd8\xff'));
 register('png','image/png image/x-png',starts('\x89PNG\r\n\x1a\n'));
 register('gif','image/gif',text=>/^GIF8[79]a/.test(text));
 register('webp','image/webp',riff('WEBP'));
 register('bmp','image/bmp image/x-ms-bmp',starts('BM'));
 register('tif tiff','image/tiff',text=>/^(II\x2a\x00|MM\x00\x2a)/.test(text));
 register('heic heif','image/heic image/heif image/heic-sequence image/heif-sequence',
  text=>text.slice(4,8)==='ftyp'&&isImageBrand(text)&&!text.startsWith('avi',8));
 register('avif','image/avif',text=>/^ftypavi[fs]/.test(text.slice(4)));
 register('mp3','audio/mpeg audio/mp3 audio/x-mp3',text=>/^(ID3|\xff[\xe0-\xff])/.test(text));
 register('wav wave','audio/wav audio/x-wav audio/wave audio/vnd.wave',riff('WAVE'));
 register('ogg oga opus','audio/ogg audio/opus application/ogg audio/x-ogg',starts('OggS'));
 register('m4a','audio/mp4 audio/m4a audio/x-m4a video/mp4 application/mp4',mp4);
 register('aac','audio/aac audio/x-aac audio/x-hx-aac-adts',text=>/^(ADIF|\xff[\xf0\xf1\xf8\xf9])/.test(text));
 register('flac','audio/flac audio/x-flac',starts('fLaC'));
 register('webm','video/webm audio/webm video/x-matroska',ebml);
 register('mp4 m4v','video/mp4 video/x-m4v application/mp4 audio/mp4',mp4);
 register('mov','video/quicktime video/mp4',text=>mp4(text)||/^(moov|wide|mdat)/.test(text.slice(4)));
 register('avi','video/x-msvideo video/avi',riff('AVI '));
 register('mkv','video/x-matroska video/webm',ebml);
 register('3gp','video/3gpp video/mp4 audio/3gpp',mp4);
 register('mpg mpeg','video/mpeg',text=>/^\x00\x00\x01[\xba\xb3]/.test(text));

 const mimeOf=file=>String(file.mime||file.mediaType||file.type||'').split(';')[0].trim().toLowerCase();
 const validType=(format,type)=>!type||type==='application/octet-stream'||format.types.includes(type);
 function formatOf(file){
  if(!file||file.deletedAt||typeof file.name!=='string'||/[\\/\x00-\x1f\x7f-\x9f\u2028-\u202e\u2066-\u2069]/u.test(file.name))return null;
  const ext=/\.([a-z0-9]+)$/i.exec(file.name)?.[1].toLowerCase();
  const format=formats.get(ext);
  return format&&validType(format,mimeOf(file))?format:null;
 }
 const isPDF=file=>formatOf(file)?.mime==='application/pdf';
 const isShareable=file=>!!formatOf(file);
 const supported=()=>window.isSecureContext===true&&typeof File==='function'&&typeof navigator!=='undefined'&&
  typeof navigator.canShare==='function'&&typeof navigator.share==='function';

 // Keep neither the bytes nor the server's attachment key in a persistent store.
 // Invalidate pending downloads and completed files even if the same user signs back in.
 let prepared=new WeakMap();
 const forget=()=>{prepared=new WeakMap();};
 for(const event of ['mosh:login-complete','mosh:logout-complete','mosh:session-expired','mosh:account-changed']){
  document.addEventListener(event,forget);
 }
 window.addEventListener('pagehide',forget);
 const owner=()=>window.MoshApi?.user?.id;

 function checkLimit(count,size){
  if(!count)throw new DOMException('No files selected','DataError');
  if(count>MAX_FILES||size>MAX_BYTES)throw new DOMException('File sharing limit exceeded','QuotaExceededError');
 }
 async function matches(blob,format,size){
  if(!(blob instanceof Blob)||blob.size!==size||!validType(format,mimeOf(blob)))return false;
  const head=new Uint8Array(await blob.slice(0,32).arrayBuffer());
  if(!format.signature(String.fromCharCode(...head)))return false;
  return format.mime!=='application/pdf'||(await blob.slice(-1024).text()).includes('%%EOF');
 }
 async function prepareAll(attachments,signal){
  if(!supported())throw new DOMException('File sharing unavailable','NotSupportedError');
  checkLimit(Array.isArray(attachments)?attachments.length:0,0);
  const session=prepared,user=owner(),api=window.MoshApi;
  function checkSession(){
   if(signal?.aborted)throw new DOMException('Review closed','AbortError');
   if(!user||owner()!==user||session!==prepared)throw new DOMException('Account changed','InvalidStateError');
  }
  checkSession();
  const selected=attachments.map(item=>{
   const key=item?.attachmentKey||item?.key||item?.storageKey||item?.fileKey;
   const format=formatOf(item);
   if(!format||typeof key!=='string'||!key||key==='.'||key==='..')throw new DOMException('Invalid attachment','DataError');
   return {key,format,type:mimeOf(item)};
  });
  const files=[];
  let total=0;
  for(const {key,format,type} of selected){
   const path='/files/'+encodeURIComponent(key);
   const meta=await api.request(path,{cache:'no-store',redirect:'error',signal});
   checkSession();
   const size=Number(meta?.size);
   if(formatOf(meta)!==format||meta.key!==key||!Number.isSafeInteger(size)||size<=0){
    throw new DOMException('Invalid attachment metadata','DataError');
   }
   total+=size;
   checkLimit(selected.length,total);
   const blob=await api.request(path+'/content',{cache:'no-store',redirect:'error',binary:true,timeoutMs:120000,signal});
   checkSession();
   if(!await matches(blob,format,size))throw new DOMException('Invalid attachment content','DataError');
   checkSession();
   const mime=format.mime==='video/webm'&&[type,mimeOf(meta),mimeOf(blob)].includes('audio/webm')?'audio/webm':
    /\.heif$/i.test(meta.name)?'image/heif':format.mime;
   files.push(new File([blob],meta.name,{type:mime}));
  }
  for(const file of files)prepared.set(file,user);
  return files;
 }
 async function prepare(attachment){return (await prepareAll([attachment]))[0];}

 function payload(input){
  if(!supported())throw new DOMException('File sharing unavailable','NotSupportedError');
  const files=Array.isArray(input)?input.slice():[input];
  checkLimit(files.length,0);
  let total=0;
  for(const file of files){
   if(!prepared.has(file)||prepared.get(file)!==owner())throw new DOMException('Prepare files again','InvalidStateError');
   total+=file.size;
  }
  checkLimit(files.length,total);
  const data={files};
  if(!navigator.canShare(data))throw new DOMException('Cannot share these files','NotSupportedError');
  return data;
 }
 function canShare(input){
  try{payload(input);return true;}catch{return false;}
 }
 // No awaits here. The browser requires transient activation from the user's click.
 function share(input){
  const data=payload(input);
  return navigator.share(data);
 }

 window.MoshStaffShare=Object.freeze({isPDF,isShareable,supported,prepare,prepareAll,canShare,share,MAX_FILES,MAX_BYTES});
})();
