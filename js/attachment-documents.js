// Read-only, bounded previews. Never extract files to disk, follow document
// links, import document markup into the page, or evaluate spreadsheet formulas.
(() => {
 'use strict';
 const supports=(ext,mime)=>/^(docx|xlsx|pptx|odt|odp|ods|zip|rar|psd|psb|ai|txt|md|csv|tsv|log|json|xml|srt|vtt|html|css|js)$/.test(ext)||mime.startsWith('text/');
 const decoder=new TextDecoder();
 const node=(tag,text)=>{
  const el=document.createElement(tag);
  if(text!=null)el.textContent=text;
  return el;
 };
 const requireOk=ok=>{if(!ok)throw new Error('Unsupported or damaged preview');};
 function zip(bytes,signal){
  const view=new DataView(bytes.buffer);
  const u16=i=>view.getUint16(i,true),u32=i=>view.getUint32(i,true);
  let p=bytes.length-22;
  while(p>=0&&p>=bytes.length-65557&&u32(p)!==0x06054b50)p--;
  requireOk(p>=0&&u32(p)===0x06054b50&&u16(p+4)===0);
  const count=u16(p+10),entries=new Map();
  requireOk(count<=5000);
  p=u32(p+16);
  for(let i=0;i<count;i++){
   requireOk(u32(p)===0x02014b50);
   const name=decoder.decode(bytes.subarray(p+46,p+46+u16(p+28)));
   entries.set(name,{offset:u32(p+42),method:u16(p+10),encrypted:u16(p+8)&1,size:u32(p+24),length:u32(p+20)});
   p+=46+u16(p+28)+u16(p+30)+u16(p+32);
  }
  let remaining=12*1024*1024;
  async function xml(name){
   const f=entries.get(name);
   requireOk(f&&!f.encrypted&&[0,8].includes(f.method)&&f.size<=Math.min(remaining,5*1024*1024));
   const a=f.offset,start=a+30+u16(a+26)+u16(a+28);
   requireOk(u32(a)===0x04034b50&&start+f.length<=bytes.length);
   const data=bytes.subarray(start,start+f.length);
   let text;
   if(f.method===0){
    requireOk(f.length===f.size);text=decoder.decode(data);
   }else{
    const reader=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
    const out=new Uint8Array(f.size);
    let at=0;
    try{
     while(true){
      signal.throwIfAborted();
      const {value,done}=await reader.read();
      if(done)break;
      out.set(value,at);at+=value.length;
     }
    }finally{await reader.cancel();}
    requireOk(at===f.size);text=decoder.decode(out);
   }
   remaining-=f.size;
   requireOk(!/<!DOCTYPE|<!ENTITY/i.test(text));
   const doc=new DOMParser().parseFromString(text,'application/xml');
   requireOk(!doc.querySelector('parsererror'));
   return doc;
  }
  return {entries,xml};
 }
 function rarNames(bytes){
  const view=new DataView(bytes.buffer),out=[];
  requireOk(decoder.decode(bytes.subarray(0,6))==='Rar!\x1a\x07');
  let i=7;
  if(bytes[6]===1){
   i++;
   const vint=()=>{
    let n=0;
    for(let k=0;k<8;k++){
     const v=view.getUint8(i++);n+=(v&127)*128**k;
     if(v<128)return n;
    }
    throw Error();
   };
   while(i<bytes.length&&out.length<500){
    i+=4;
    const length=vint(),end=i+length,type=vint(),flags=vint();
    if(flags&1)vint();
    const packed=flags&2?vint():0;
    requireOk(end<=bytes.length&&end>=i);
    if(type===2){
     const attr=vint();vint();vint();
     if(attr&2)i+=4;
     if(attr&4)i+=4;
     vint();vint();const n=vint();
     requireOk(i+n<=end);
     out.push(decoder.decode(bytes.subarray(i,i+n)));
    }
    if(type===5)break;
    i=end+packed;
   }
  }else{
   requireOk(bytes[6]===0);
   while(i+7<=bytes.length&&out.length<500){
    const type=bytes[i+2],flags=view.getUint16(i+3,true),len=view.getUint16(i+5,true);
    requireOk(len>=7&&i+len<=bytes.length);
    let packed=flags&0x8000?view.getUint32(i+7,true):0;
    if(type===0x74){
     const n=view.getUint16(i+26,true),start=i+32+(flags&256?8:0);
     if(flags&256)packed+=view.getUint32(i+32,true)*2**32;
     requireOk(start+n<=i+len);
     out.push(decoder.decode(bytes.subarray(start,start+n)).split('\0')[0]);
    }
    i+=len+packed;
   }
  }
  return out;
 }
 function thumbnail(bytes){
  const view=new DataView(bytes.buffer),u32=i=>view.getUint32(i);
  requireOk(u32(0)===0x38425053);
  let i=30+u32(26);
  const end=i+4+u32(i);i+=4;
  requireOk(end<=bytes.length);
  while(i+12<=end){
   requireOk(u32(i)===0x3842494d);
   const id=view.getUint16(i+4),n=bytes[i+6]+1;
   i+=6+n+(n%2);
   const length=u32(i);i+=4;
   if((id===1036||id===1033)&&length>28&&i+length<=end&&u32(i)===1)
    return new Blob([bytes.subarray(i+28,i+length)],{type:'image/jpeg'});
   i+=length+(length%2);
  }
  throw Error();
 }
 const tags=(doc,tag)=>Array.from(doc.getElementsByTagNameNS('*',tag));
 const words=el=>tags(el,'t').map(t=>t.textContent).join('');
 async function read(blob,ext,signal,label){
  const root=node('article');root.className='mp-document';
  const notice=node('small',label('معاينة مختصرة للمحتوى. التنسيق الكامل في الأصل.','Content preview. Download the original for full formatting.'));
  root.append(notice);
  const list=names=>{
   requireOk(names.length);
   root.append(node('h3',label('محتويات الأرشيف','Archive contents')));
   for(const name of names.slice(0,500))root.append(node('p',name));
  };
  if(ext==='ai'){
   requireOk((await blob.slice(0,1024).text()).includes('%PDF-'));
   return blob.slice(0,blob.size,'application/pdf');
  }
  if(!/^(docx|xlsx|pptx|odt|ods|odp|zip|rar|psd|psb)$/.test(ext)){
   const text=await blob.slice(0,256*1024).text();
   root.append(node('pre',text));return root;
  }
  const bytes=new Uint8Array(await blob.arrayBuffer());
  signal.throwIfAborted();
  if(ext==='psd'||ext==='psb')return thumbnail(bytes);
  if(ext==='rar'){list(rarNames(bytes));return root;}
  const {entries,xml}=zip(bytes,signal);
  if(ext==='zip'){list([...entries.keys()]);return root;}
  const paragraphs=doc=>{
   for(const p of tags(doc,'p').slice(0,800)){
    const text=ext.startsWith('od')?p.textContent:words(p);
    if(text.trim())root.append(node('p',text));
   }
  };
  if(ext==='docx')paragraphs(await xml('word/document.xml'));
  else if(ext.startsWith('od'))paragraphs(await xml('content.xml'));
  else if(ext==='pptx'){
   const slides=[...entries.keys()].filter(k=>/^ppt\/slides\/slide\d+\.xml$/.test(k)).sort((a,b)=>a.localeCompare(b,'en',{numeric:true}));
   for(const [i,name] of slides.slice(0,40).entries()){
    root.append(node('h3',label('شريحة ','Slide ')+(i+1)));paragraphs(await xml(name));
   }
  }else{
   const shared=entries.has('xl/sharedStrings.xml')?tags(await xml('xl/sharedStrings.xml'),'si').map(words):[];
   const workbook=await xml('xl/workbook.xml');
   const rels=tags(await xml('xl/_rels/workbook.xml.rels'),'Relationship');
   for(const sheet of tags(workbook,'sheet').slice(0,10)){
    if(['hidden','veryHidden'].includes(sheet.getAttribute('state')))continue;
    const rel=rels.find(r=>r.getAttribute('Id')===sheet.getAttribute('r:id'));
    if(!rel||rel.getAttribute('TargetMode')==='External')continue;
    const name=rel.getAttribute('Target').replace(/^\/?xl\//,'');
    if(!/^worksheets\/[^/]+\.xml$/.test(name))continue;
    const doc=await xml('xl/'+name),table=node('table');table.dir='ltr';
    root.append(node('h3',sheet.getAttribute('name')),table);
    for(const row of tags(doc,'row').slice(0,150)){
     const tr=table.insertRow();tr.insertCell().textContent=row.getAttribute('r')||'';
     for(const cell of tags(row,'c').slice(0,40)){
      const col=(cell.getAttribute('r')||'').match(/^[A-Z]+/)?.[0];
      const index=col?[...col].reduce((n,c)=>n*26+c.charCodeAt(0)-64,0):tr.cells.length;
      if(index>40)break;
      while(tr.cells.length<index)tr.insertCell();
      const v=tags(cell,'v')[0]?.textContent,type=cell.getAttribute('t');
      tr.insertCell().textContent=String(type==='s'?shared[v]??'':type==='inlineStr'?words(cell):v??'').slice(0,1500);
     }
    }
   }
  }
  requireOk(root.children.length>1);return root;
 }
 window.MoshDocumentPreview={read,supports};
})();
