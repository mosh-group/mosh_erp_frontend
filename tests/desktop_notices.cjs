const assert = require('node:assert/strict');
const { test } = require('node:test');
const { appUrl, present } = require('../desktop/notices.cjs');

test('desktop opens the local MOSH server or a secure hosted site', () => {
  assert.equal(appUrl('http://localhost:5500/').origin, 'http://localhost:5500');
  assert.equal(appUrl('http://127.0.0.1:5500/').origin, 'http://127.0.0.1:5500');
  assert.equal(appUrl('https://erp.example.com/').origin, 'https://erp.example.com');
  for (const url of [
    'http://example.com/', 'http://localhost.example.com/', 'https://account:password@localhost/',
    'file:///C:/Windows/file.txt', 'not-a-url',
  ]) assert.equal(appUrl(url), null);
});

test('native alerts localize their own text and preserve the mute setting', () => {
  assert.deepEqual(present({
    id: 'communication:chat:13', kind: 'chat', language: 'ar',
    sound: true, title: 'private message', body: 'secret',
  }), {
    id: 'communication:chat:13',
    card: {
      kind: 'chat', language: 'ar', title: 'لديك رسالة جديدة',
      body: 'افتح MOSH لعرض التفاصيل.', sound: true,
    },
  });
  assert.equal(present({id:'inbox:N19-13',kind:'task',variant:'assignment'}).card.title, 'لديك مهمة جديدة');
  assert.equal(present({id:'communication:mail:9',kind:'mail',language:'en',sound:false}).card.sound, false);
  assert.equal(present({id:'bad <value>',kind:'task'}), null);
  assert.equal(present({id:'communication:mail:9',kind:'toString'}), null);
});

test('prayer countdown and entry use the company schedule event kind', () => {
  const entry = {id:'prayer:asr-ending-1', kind:'prayer', variant:'asr:ending'};
  assert.match(present(entry).card.title, /خمس دقائق/);
  assert.equal(present(entry).card.body, 'صلاة العصر');
  assert.equal(present({...entry,variant:'asr:start',language:'en'}).card.title, 'Prayer time has started');
  assert.equal(present({...entry,variant:'__proto__:ending'}), null);
});
