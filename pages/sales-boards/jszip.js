/* Small XLSX package writer. Uncompressed ZIP records, UTF-8 names. No network or third-party dependencies. */
(() => {
  'use strict';
  const encoder = new TextEncoder();
  const crcTable = Uint32Array.from({length:256}, (_, i) => {
    let n = i;
    for (let j=0; j<8; j++) n = (n >>> 1) ^ (n & 1 ? 0xedb88320 : 0);
    return n >>> 0;
  });
  function crc32(bytes) {
    let crc = 0xffffffff;
    for (const byte of bytes) crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 255];
    return (crc ^ 0xffffffff) >>> 0;
  }
  function header(length,signature) {
    const view = new DataView(new ArrayBuffer(length));
    view.setUint32(0,signature,true);
    return {data:view.buffer,w:(i,v)=>view.setUint16(i,v,true),d:(i,v)=>view.setUint32(i,v,true)};
  }
  window.MoshArchive = class {
    constructor() {
      this.local=[]; this.central=[]; this.offset=0; this.count=0; this.centralSize=0;
    }
    file(path,content) {
      const bytes=typeof content==='string'?encoder.encode(content):content;
      const name=encoder.encode(path), crc=crc32(bytes);
      if(this.offset+bytes.length>0xfffff000 || this.count>=65000) throw Error('حجم الملف كبير جداً، يرجى تقسيم العرض.');
      const local=header(30,0x04034b50), main=header(46,0x02014b50);
      local.w(4,20);local.w(6,0x800);local.w(12,0x5821);local.d(14,crc);
      local.d(18,bytes.length);local.d(22,bytes.length);local.w(26,name.length);
      main.w(4,20);main.w(6,20);main.w(8,0x800);main.w(14,0x5821);main.d(16,crc);
      main.d(20,bytes.length);main.d(24,bytes.length);main.w(28,name.length);main.d(42,this.offset);
      this.local.push(local.data,name,bytes);this.central.push(main.data,name);
      this.offset+=30+name.length+bytes.length;this.centralSize+=46+name.length;this.count++;
    }
    blob(mime) {
      const end=header(22,0x06054b50);
      end.w(8,this.count);end.w(10,this.count);end.d(12,this.centralSize);end.d(16,this.offset);
      return new Blob([...this.local,...this.central,end.data],{type:mime});
    }
  };
})();
