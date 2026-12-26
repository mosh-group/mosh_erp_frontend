'use strict';
// Offline UI checks. The fake API owns the data and returns a new snapshot on every request.
const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
let chromium;
try { ({chromium}=require('playwright')); } catch (err) { if(err.code!=='MODULE_NOT_FOUND')throw err; }
const executablePath=process.env.CHROMIUM_PATH||process.env.MOSH_CHROME;
const skip=!chromium?'Playwright not installed':!executablePath&&!fs.existsSync(chromium.executablePath())&&'Set CHROMIUM_PATH or install Playwright Chromium';

function mountDemo(){
 const people=['نور عيسى','ليلى كريم','رامي حمد','سلمى عمر','أحمد ناصر','ريم شريف','وليد منصور'].map((name,i)=>({id:'p'+i,name,department:'التصميم'}));
 const rows=people.map(({id,name},i)=>({
  id:'m'+i,latestMessageId:'m'+i,clearedThrough:null,thread_key:i===1?'team':'me:'+id,sender_id:id,sender_name:name,
  ...(i===1?{groupId:'team',subject:'فريق التصميم'}:{peer:id}),
  body:['ملفات التصميم جاهزة','نعتمد النسخة الثانية؟','موعد التصوير صباحاً','وصلت الصور','تم التسليم','شكراً','تمت المراجعة'][i],
  created_at:new Date(Date.now()-(i+1)*60000).toISOString(),read_at:i===1?null:'2026-12-01',
  pinned:i>=2&&i<=5,archived:i===6,manualUnread:false,unreadCount:i===1?3:0
 }));
 window.calls={writes:[],opened:[],unexpected:[]};
 async function request(url,{method='GET',body}={}){
  const {pathname,searchParams:q}=new URL(url,'https://fixture.invalid');
  if(url==='/directory')return {people};
  if(method==='PATCH'&&pathname.startsWith('/chat-threads/')){
   calls.writes.push({url,method,body});
   const row=rows.find(r=>pathname==='/chat-threads/'+r.id);
   if(!row)throw Error('Unexpected thread id');
   switch(body.action){
    case 'pin':
     if(rows.filter(r=>r.pinned).length>=5)throw Error('Pin limit 5');
     row.pinned=true;break;
    case 'unpin':row.pinned=false;break;
    case 'archive':row.archived=true;row.pinned=false;break;
    case 'unarchive':row.archived=false;break;
    case 'unread':row.manualUnread=true;break;
    case 'read':row.read_at=new Date().toISOString();row.unreadCount=0;row.manualUnread=false;break;
    case 'clearUnread':row.manualUnread=false;break;
    case 'delete':rows.splice(rows.indexOf(row),1);break;
    default:throw Error('Unknown action');
   }
   return {saved:true};
  }
  if(method==='GET'&&pathname==='/messages'&&q.get('kind')==='chat'){
   if(q.has('peer')||q.has('groupId')){
    const r=rows.find(r=>q.has('peer')?r.peer===q.get('peer'):r.groupId===q.get('groupId'));
    calls.opened.push(r.id);
    return structuredClone({items:[r],lastPage:1,thread:{...r,members:people}});
   }
   const archived=rows.filter(r=>r.archived),filter=q.get('filter');
   const items=rows.filter(r=>r.archived===(filter==='archived')).sort((a,b)=>Number(b.pinned)-Number(a.pinned));
   return structuredClone({items,lastPage:1,archivedCount:archived.length,archivedUnreadCount:archived.filter(r=>r.manualUnread||r.unreadCount).length});
  }
  calls.unexpected.push({url,method,body});throw Error('Unexpected request: '+url);
 }
 window.MoshUI19={esc:v=>String(v??''),markClean(){}};
 window.MoshStaffComposer={mount(slot){
  slot.innerHTML='<div class="scc-pop" hidden></div>';
  return {busy:()=>false,hasDraft:()=>false,focus(){},destroy(){}};
 }};
 window.chat=MoshStaffChat.mount(document.querySelector('dialog'),{
  owner:'me',guard:fn=>fn(),alive:()=>true,counts(){},holder:()=>({}),request
 });
 return chat.init();
}

test('organize staff chats without opening, reading or deleting by accident',{skip},async t=>{
 const browser=await chromium.launch({executablePath});t.after(()=>browser.close());
 for(const [width,lang] of [[1240,'ar'],[390,'en']])await t.test(lang+' at '+width,async t=>{
  const page=await browser.newPage({viewport:{width,height:850},offline:true,serviceWorkers:'block'});
  t.after(()=>page.close());page.setDefaultTimeout(4000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>{errors.push(route.request().url());return route.abort();});
  await page.setContent(`<html lang="${lang}"><body><dialog open id="c09Communication" class="sc-dialog"><div class="r19-dialog-body"><div class="sc-app"></div></div></dialog></body></html>`);
  await page.addStyleTag({path:path.join(__dirname,'../css/staff-chat.css')});
  await page.addScriptTag({path:path.join(__dirname,'../js/staff-chat.js')});
  await page.evaluate(mountDemo);
  const control=(action,id)=>page.locator('[data-sc="'+action+'"]'+(id?'[data-key="'+id+'"]':'')+':visible').first();
  const row=id=>page.locator('[data-sc=thread][data-key="'+id+'"]');
  const menu=id=>control('row-menu',id).click();
  const pick=action=>page.locator('.sc-popup [data-sc="'+action+'"]').click();
  const choose=async(id,action)=>{await menu(id);await pick(action);};
  const refresh=()=>page.evaluate(()=>chat.refresh());
  const writes=()=>page.evaluate(()=>calls.writes);
  const expected=[];
  const check=async(id,action)=>{
   expected.push({url:'/chat-threads/'+id,method:'PATCH',body:{action}});
   assert.deepEqual(await writes(),expected);
  };
  const wa=page.locator('.sc-whatsapp');
  assert(await wa.isVisible());
  assert.equal(await wa.getAttribute('href'),'https://web.whatsapp.com/');
  assert.equal(await wa.getAttribute('target'),'_blank');
  assert.deepEqual((await wa.getAttribute('rel')).split(/\s+/).sort(),['noopener','noreferrer']);

  await menu('m1');
  assert.deepEqual(await page.evaluate(()=>calls),{writes:[],opened:[],unexpected:[]});
  assert.equal(await page.locator('.sc-app[data-open]').count(),0);
  const bounds=await page.locator('.sc-popup').boundingBox();
  assert(bounds&&bounds.x>=0&&bounds.x+bounds.width<=width+1&&bounds.y>=0&&bounds.y+bounds.height<=851);
  await pick('read');await check('m1','read');
  await choose('m0','pin');await check('m0','pin');await refresh();
  assert(await row('m0').locator('.sc-pin').isVisible());
  assert.equal(await page.locator('.sc-list .sc-pin').count(),5);
  await choose('m1','pin');await check('m1','pin');
  await page.locator('.sc-notice:visible').filter({hasText:/5|٥/}).waitFor();
  assert.equal(await row('m1').locator('.sc-pin').count(),0);
  await choose('m0','unpin');await check('m0','unpin');
  assert.equal(await row('m0').locator('.sc-pin').count(),0);
  await choose('m0','unread');await check('m0','unread');await refresh();
  assert(await row('m0').locator('.sc-manual-dot').isVisible());
  await choose('m0','archive');await check('m0','archive');await refresh();
  assert.equal(await row('m0').count(),0);
  await control('archived').click();
  await row('m0').waitFor();
  assert.equal(await row('m1').count(),0);
  await choose('m0','unarchive');await check('m0','unarchive');
  assert.equal(await row('m0').count(),0);
  await control('all').click();
  await row('m0').waitFor();
  assert(await row('m0').locator('.sc-manual-dot').isVisible());
  await choose('m1','delete');await control('cancel-delete').click();
  assert.deepEqual(await writes(),expected);
  assert(await row('m1').isVisible());
  await choose('m1','delete');await control('confirm-delete').click();
  await check('m1','delete');await refresh();
  assert.equal(await row('m1').count(),0);
  assert.deepEqual(await page.evaluate(()=>calls.opened),[]);
  await row('m0').click();
  await page.locator('[data-msg=m0]').waitFor();
  await check('m0','clearUnread');
  await refresh();
  if(width<760)await control('back').click();
  assert(await row('m0').isVisible());
  assert.equal(await row('m0').locator('.sc-manual-dot').count(),0);
  assert.deepEqual(await page.evaluate(()=>calls.unexpected),[]);
  assert.deepEqual(errors,[]);
 });
});
