// Render the existing MOSH crest into the installation icon's safe area.
const fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
(async()=>{
 const root=path.resolve(__dirname,'..');
 const source=fs.readFileSync(path.join(root,'css/mosh-group.css'),'utf8').match(/data:image\/webp;base64,[A-Za-z0-9+/=]+/)[0];
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
  const page=await browser.newPage();
  const icons=await page.evaluate(async src=>{
   const img=new Image();img.src=src;await img.decode();
   return [192,512].map(size=>{
    const canvas=document.createElement('canvas');canvas.width=canvas.height=size;
    const ctx=canvas.getContext('2d');ctx.fillStyle='#0b0e10';ctx.fillRect(0,0,size,size);
    const width=size*.70;ctx.drawImage(img,(size-width)/2,(size-width)/2,width,width);
    return {size,data:canvas.toDataURL('image/png').split(',')[1]};
   });
  },source);
  fs.mkdirSync(path.join(root,'pwa'),{recursive:true});
  for(const icon of icons)fs.writeFileSync(path.join(root,`pwa/icon-${icon.size}.png`),Buffer.from(icon.data,'base64'));
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
