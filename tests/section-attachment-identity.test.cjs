const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const sample = text => new File([text], 'proof.png', {type:'image/png', lastModified:1700000000000});
const noop = () => {};
function section(script, start, end, globals) {
  const source = fs.readFileSync(path.join(__dirname, '../js', script), 'utf8');
  const first = source.indexOf(start), last = source.indexOf(end, first);
  assert.ok(first >= 0 && last > first, 'Missing section in ' + script);
  let n = 0;
  return vm.runInNewContext('(' + source.slice(first, last).trim() + ')',
    {File, uid:()=>String(++n), ...globals}, {filename:script});
}

test('Task returns retain different files with identical metadata and enforce the file limit', () => {
  const rows = [];
  let n = 0;
  const add = section('54-mosh-task-inbox.js', 'function addReturnFiles(', 'function releaseReturnFiles(', {
    $:()=>({open:true,dataset:{taskId:'T'}}), task:()=>({}), busy:new Set(), returnAttempt:null,
    user:()=>({id:'A'}), returnOwner:'A', allowed:()=>true, canReturn:()=>true,
    returnFiles:rows, RETURN_FILE_LIMIT:5, returnUid:()=>String(++n), returnFileIssue:noop,
    returnError:noop, renderReturnFiles:noop
  });
  const a=sample('ABCD'), b=sample('WXYZ');
  assert.equal(add([a,b]),true);
  assert.equal(add([a]),true);
  assert.deepEqual(rows.map(row=>row.file),[a,b]);
  assert.notEqual(rows[0].id,rows[1].id);
  assert.equal(add(['1111','2222','3333','4444'].map(sample)),false);
  assert.equal(rows.length,2);
});

test('IT keeps both files, retries only the failed upload and gives a replacement a new key', async () => {
  const calls=[], holder={files:new Map()}, a=sample('ABCD'), b=sample('WXYZ');
  const attach=section('r31-it.js','async function attached(', 'function edit(kind,', {
    guard:noop, api:()=>({upload:async record=>{
      calls.push(record);
      if(calls.length===2)throw Error('offline');
      return record.key;
    }})
  });
  const save=(...files)=>{
    const fd=new FormData();
    for(const f of files)fd.append('attachments',f);
    return attach(fd,null,holder,{fileKeys:['saved']},'A');
  };
  await assert.rejects(save(a,b),/offline/);
  const keys=await save(a,b);
  assert.deepEqual(calls.map(c=>c.blob),[a,b,b]);
  assert.notEqual(calls[0].key,calls[1].key);
  assert.equal(calls[1].key,calls[2].key);
  assert.deepEqual([...keys],['saved',calls[0].key,calls[1].key]);
  const changed=await save(sample('1234'));
  assert.equal(changed.length,2);
  assert.equal(keys.includes(changed[1]),false);
  await assert.rejects(save(sample('')),/فارغ/);
});

test('HR scans, signatures and receipts never reuse the first upload after replacement', async () => {
  const calls=[];
  const upload=section('r29-workflows.js','async function uploadFile(', 'function contractScan(', {
    api:()=>({upload:async record=>{calls.push(record);return record.key;}})
  });
  for(const kind of ['hr-contract','hr-signature','hr-settlement']){
    const holder={},a=sample('ABCD'),b=sample('WXYZ');
    const first=await upload(a,holder,kind);
    assert.equal(await upload(a,holder,kind),first);
    holder.pending={};
    await assert.rejects(upload(b,holder,kind),/الحفظ السابق/);
    holder.pending=null;
    assert.notEqual(await upload(b,holder,kind),first);
    assert.equal(calls.at(-1).blob,b);
  }
  assert.equal(calls.length,6);
});

test('Facebook retries the same selected media but never sends an old blob for a replacement', async () => {
  let submit,n=0;
  const calls=[],holder={}, a=sample('ABCD'),b=sample('WXYZ');
  const compose=section('r34-social.js','function compose(id=', 'function decision(', {
    cap:()=>true,model:{},customerId:'C',local:String,E:String,$:noop,
    U:{note:noop,select:noop,area:noop,field:noop,guard:noop,attachFileClear:noop,
      form:(id,title,html,save)=>{submit=save;},commit:(h,url,body)=>body,uid:()=>String(++n)},
    window:{MoshUpload31:{upload:async record=>{calls.push(record);return record.key;}}}
  });
  compose();
  const save=file=>{
    const fd=new FormData();
    fd.append('media',file);
    fd.append('mediaKind','image');
    fd.append('mode','draft');
    return submit(fd,null,holder,{});
  };
  const first=await save(a);
  assert.equal((await save(a)).attachmentKey,first.attachmentKey);
  holder.pending={};
  await assert.rejects(save(b),/الحفظ السابق/);
  holder.pending=null;
  assert.notEqual((await save(b)).attachmentKey,first.attachmentKey);
  assert.deepEqual(calls.map(c=>c.blob),[a,a,b]);
});
