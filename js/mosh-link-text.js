/* Render untrusted plain text as safe, clickable web links. No fetching or storage. */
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
 function html(value,formatPlain=escape){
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
 const renderedValues=new WeakMap();
 function set(node,value){
  if(!node)return;
  const source=String(value??'');
  if(renderedValues.get(node)===source&&node.textContent===source)return;
  node.innerHTML=html(source);
  renderedValues.set(node,source);
 }
 return Object.freeze({html,set});
});
