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
