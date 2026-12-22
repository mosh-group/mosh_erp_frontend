const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..');
test('install manifest has stable identity, safe scope and real raster icons at both required sizes',()=>{
 const m=JSON.parse(fs.readFileSync(path.join(root,'manifest.webmanifest')));
 assert.equal(m.id,'/');assert.equal(m.scope,'/');assert.equal(m.start_url,'/');assert.equal(m.display,'standalone');
 assert.ok(m.name&&m.short_name);assert.equal(m.prefer_related_applications,false);
 for(const size of [192,512]){
  const icon=m.icons.find(icon=>icon.sizes===`${size}x${size}`);assert.ok(icon);assert.equal(icon.type,'image/png');
  const bytes=fs.readFileSync(path.join(root,icon.src));assert.equal(bytes.subarray(1,4).toString(),'PNG');
  assert.equal(bytes.readUInt32BE(16),size);assert.equal(bytes.readUInt32BE(20),size);
 }
});
function worker(fetch){
 const events={};
 vm.runInNewContext(fs.readFileSync(path.join(root,'mosh-push-sw.js'),'utf8'),{
  self:{registration:{scope:'https://app.example/'},addEventListener:(name,fn)=>events[name]=fn},URL,URLSearchParams,Response,fetch,
  caches:{open(){throw Error('Application responses must never be cached');}}
 });
 return request=>{let response;events.fetch({request,respondWith:p=>response=p});return response;};
}
test('navigation uses the current network response, never a cached login or workspace',async()=>{
 let calls=0;const response=new Response('current release');
 const dispatch=worker(async()=>{calls++;return response;});
 assert.equal(await dispatch({url:'https://app.example/',method:'GET',mode:'navigate'}),response);
 assert.equal(calls,1);
});
test('offline launch has a public retry screen without account information',async()=>{
 const dispatch=worker(async()=>{throw new TypeError('offline');});
 const response=await dispatch({url:'https://app.example/index.html',method:'GET',mode:'navigate'});
 assert.equal(response.status,503);assert.equal(response.headers.get('Cache-Control'),'no-store');
 assert.match(await response.text(),/إعادة المحاولة/);
});
test('API writes, attachments, scripts and external navigation are never intercepted',()=>{
 const dispatch=worker(()=>{throw Error('Must not fetch here');});
 for(const request of [
  {url:'https://app.example/api/tasks',method:'POST',mode:'cors'},
  {url:'https://app.example/api/bootstrap',method:'GET',mode:'cors'},
  {url:'https://app.example/private/attachment',method:'GET',mode:'navigate'},
  {url:'https://app.example/js/api-boot.js',method:'GET',mode:'no-cors'},
  {url:'https://other.example/',method:'GET',mode:'navigate'}
 ])assert.equal(dispatch(request),undefined);
});
