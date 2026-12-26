const test=require('node:test');
const assert=require('node:assert/strict');
const {html}=require('../js/mosh-link-text.js');
const links=s=>[...html(s).matchAll(/href="([^"]+)"/g)].map(m=>m[1]);
test('Arabic and English text, multiple links and www',()=>{
 assert.deepEqual(links('شوف https://drive.google.com/file/d/abc/view?usp=sharing و www.example.com'),['https://drive.google.com/file/d/abc/view?usp=sharing','https://www.example.com/']);
 assert.deepEqual(links('Open HTTP://example.com/a\nhttps://example.org'),['http://example.com/a','https://example.org/']);
});
test('surrounding punctuation and balanced parentheses',()=>{
 assert.deepEqual(links('(https://example.com/a(b)). و https://example.org،'),['https://example.com/a(b)','https://example.org/']);
 assert.match(html('https://example.com،'),/<\/a>،$/);
});
test('unsafe protocols, credentials and HTML never become active markup',()=>{
 assert.deepEqual(links('javascript:alert(1) data:text/html,test ftp://example.org mail@www.example.com https://user:pass@example.com'),[]);
 assert.deepEqual(links('https://example.com\\@evil.org'),[]);
 const text=html('<img src=x onerror=alert(1)> https://example.com/?a=1&b=2');
 assert.match(text,/^&lt;img/);
 assert.match(text,/a=1&amp;b=2/);
 assert.match(text,/target="_blank" rel="noopener noreferrer"/);
 assert.doesNotMatch(text,/<img/);
});
test('preserves plain text and delegates safe staff formatting only outside URLs',()=>{
 assert.equal(html('  مرحبا\nالعالم  '),'  مرحبا\nالعالم  ');
 assert.equal(html(null),'');
 assert.match(html('*bold* https://example.com/a_b',s=>s.replace('*bold*','<strong>bold</strong>')),/^<strong>bold<\/strong> <a/);
});
const {uncPath,networkUri,set}=require('../js/mosh-link-text.js');
const sample=String.raw`\\fileserver\Company Share\المجلد المشترك\قسم المونتاج`;
test('UNC folder with Arabic, spaces and web links on separate lines',()=>{
 const out=html('مرحبا\n'+sample+'\nhttps://example.org');
 assert.match(out,/mosh-network-card/);
 assert.match(out,/فتح المجلد/);
 assert.ok(out.includes(sample));
 assert.deepEqual(links('مرحبا\n'+sample+'\nhttps://example.org'),['https://example.org/']);
 assert.equal(uncPath(sample+'\\'),sample);
 const token=networkUri(sample).split('/')[1];
 assert.match(token,/^[A-Za-z0-9_-]+$/);
 assert.equal(Buffer.from(token,'base64url').toString('utf8'),sample);
});
test('quoted UNC, multiple separate paths and no generated network href',()=>{
 const out=html('"'+sample+'"\n'+String.raw`\\fileserver\share\two`);
 assert.equal((out.match(/class="mosh-network-card"/g)||[]).length,2);
 assert.doesNotMatch(out,/href=|src=|<iframe|mosh-network:open/);
});
test('reject malformed, device, traversal, administrative and executable-like paths',()=>{
 for(const path of [String.raw`\\?\C:\Windows`,String.raw`\\.\PIPE\name`,String.raw`\\fileserver\C$\Windows`,String.raw`\\fileserver\share\..\other`,String.raw`\\fileserver\share\AUX.txt`,String.raw`\\fileserver\share\name:stream`,String.raw`\\fileserver\share\bad.`,String.raw`\\fileserver@outside\share`,String.raw`\\fileserver\share\a/b`,String.raw`\\fileserver\share\bad<script>`,String.raw`C:\Windows\System32`]){
  assert.equal(uncPath(path),'',path);
  assert.equal(networkUri(path),'',path);
  assert.doesNotMatch(html(path),/mosh-network-card/,path);
 }
});
test('UNC attribute and visible folder name escape HTML characters',()=>{
 const out=html(String.raw`\\fileserver\share\O'Brien & Team`);
 assert.match(out,/O&#39;Brien &amp; Team/);
 assert.doesNotMatch(out,/href=/);
});
test('file-like UNC path exposes file and containing-folder actions separately',()=>{
 const file=sample+'\\إعلان الشركة.mp4';
 const out=html(file);
 assert.match(out,/data-mosh-network-action="file">فتح الملف/);
 assert.match(out,/data-mosh-network-action="parent">فتح مجلد الملف/);
 assert.match(out,/data-mosh-network-action="copy"/);
 assert.doesNotMatch(out,/data-mosh-network-action="open"/);
 for(const verb of ['file','parent','open']){
  const uri=networkUri(file,verb);
  assert.match(uri,new RegExp('^mosh-network:'+verb+'/[A-Za-z0-9_-]+$'));
  assert.equal(Buffer.from(uri.split('/')[1],'base64url').toString('utf8'),file);
 }
 assert.equal(networkUri(file,'execute'),'');
});
test('folder path keeps the folder button; dotted folder with trailing slash is a folder',()=>{
 for(const dir of [sample,sample+'\\Version.2026\\',String.raw`\\fileserver\Share.name`]){
  const out=html(dir);
  assert.match(out,/data-mosh-network-action="open"/);
  assert.doesNotMatch(out,/data-mosh-network-action="file"/);
 }
});
test('uncertain or dangerous file-like extensions never become native hrefs',()=>{
 for(const file of [sample+'\\report.exe',sample+'\\report.lnk',sample+'\\report.docm']){
  const out=html(file);
  assert.match(out,/data-mosh-network-action="parent"/);
  assert.doesNotMatch(out,/href=|src=|<iframe|mosh-network:/);
 }
});

const {networkPath,smbPath,desktopPlatform}=require('../js/mosh-link-text.js');
test('Finder SMB and Windows UNC preserve Unicode and literal escapes with a single decode',()=>{
 const file=sample+'\\إعلان 🎬 #1 50% & %2F.pdf';
 const smb='smb://fileserver/Company%20Share/'+['المجلد المشترك','قسم المونتاج','إعلان 🎬 #1 50% & %2F.pdf'].map(encodeURIComponent).join('/');
 assert.equal(smbPath(file),smb);
 assert.equal(smbPath(smb),smb);
 assert.equal(networkPath(smb),file);
 assert.equal(networkPath('SMB://fileserver/Company Share/تصميم/'),String.raw`\\fileserver\Company Share\تصميم`);
 for(const verb of ['open','parent','file'])assert.equal(networkUri(smb,verb),networkUri(file,verb));
 assert.match(html(smb),/إعلان 🎬 #1 50% &amp; %2F.pdf/);
 assert.match(html(smb),/smb:\/\/<bdi dir="auto">fileserver<\/bdi>.*المجلد المشترك.*%231 50%25 &amp; %252F.pdf/);
 assert.doesNotMatch(html(smb),/%D8%/);
 assert.doesNotMatch(html(smb),/href=|src=|<iframe|mosh-network:/);
});
test('invalid SMB paths stay inert before URL normalization, including encoded traversal and separators',()=>{
 for(const tail of ['','server','server/','server//x','bad..host/share','me:pw@host/share','host:445/share','host/C%24',
  'host/s/../x','host/s/.%2E/x','host/s/%2e/x','host/s/%2Fx','host/s/a%5cb','host/s/a\\b','host/s/x?y','host/s/x#y',
  'host/s/%00','host/s/%E2%80%AEabc','host/s/%E2%80%A8abc','host/s/%ED%A0%80','host/s/%zz','host/s/%3Cimg%3E','host/s/CON.txt']){
  const input='smb://'+tail;
  for(const parse of [networkPath,smbPath,networkUri])assert.equal(parse(input),'',input);
  assert.doesNotMatch(html(input),/mosh-network-card|href=|src=/,input);
 }
});
test('a dotted Finder folder stays a folder next to UNC and ordinary web links',()=>{
 const dir='smb://server/Share/Version.2026/';
 assert.match(html(dir),/data-mosh-network-action="open"/);
 assert.doesNotMatch(html(dir),/data-mosh-network-action="file"/);
 const line='https://example.org '+dir+' '+sample+' www.example.com';
 assert.equal((html(line).match(/class="mosh-network-card"/g)||[]).length,2);
 assert.deepEqual(links(line),['https://example.org/','https://www.example.com/']);
});
test('desktop detection excludes iPad desktop mode and mobile browsers',()=>{
 assert.equal(desktopPlatform({platform:'MacIntel'}),'mac');
 assert.equal(desktopPlatform({userAgentData:{platform:'macOS'}}),'mac');
 assert.equal(desktopPlatform({platform:'Win32'}),'win');
 for(const nav of [{platform:'MacIntel',maxTouchPoints:5},{platform:'MacIntel',userAgent:'iPhone'},
  {userAgentData:{platform:'macOS',mobile:true}},{platform:'Linux x86_64'}])assert.equal(desktopPlatform(nav),'');
});
test('only trusted clicks can launch, with separate Mac and Windows downloads and setup acknowledgments',async()=>{
 const source=require('node:fs').readFileSync(require.resolve('../js/mosh-link-text.js'),'utf8');
 const values=new Map(),file=sample+'\\film.mp4';
 const pack=name=>({name,href:'data:application/zip;base64,UEsDBA=='});
 const mac=pack('MOSH-Network-Link-macOS-IT.zip'),win=pack('MOSH-Network-Link-IT.zip');
 for(const [platform,expected,copy] of [['MacIntel',mac,smbPath(file)],['Win32',win,file]]){
  let handler,actions,copied;
  const launched=[],status={replaceChildren(_,buttons){actions=buttons.children}};
  const card={dataset:{moshNetworkPath:file},querySelector:()=>status};
  const document={documentElement:{lang:'ar'},addEventListener:(_,fn)=>{handler=fn},
   createElement:()=>({dataset:{},children:[],append(el){this.children.push(el)}})};
  require('node:vm').runInNewContext(source,{document,TextEncoder,btoa,MoshNetworkDownload:win,MoshNetworkMacDownload:mac,
   navigator:{platform,clipboard:{writeText:s=>{copied=s}}},localStorage:{getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)},
   window:{location:{set href(value){launched.push(value)}}}});
  const click=(action,trusted=true)=>{
   const button={dataset:typeof action==='string'?{moshNetworkAction:action}:action.dataset,closest:()=>card};
   return handler({isTrusted:trusted,target:{closest:s=>s.startsWith('button')?button:null},preventDefault(){},stopPropagation(){}});
  };
  await click('copy');assert.equal(copied,copy);
  await click('parent',false);assert.equal(actions,undefined);
  await click('parent');assert.deepEqual(launched,[]);
  assert.equal(actions[0].download,expected.name);
  await click(actions[1]);await click('file');
  assert.deepEqual(launched,[networkUri(file,'parent'),networkUri(file,'file')]);
 }
 assert.equal(values.size,2);
});
