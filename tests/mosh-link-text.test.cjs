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
