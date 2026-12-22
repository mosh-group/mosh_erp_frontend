/* Install UI only. Account/session storage and task transport remain unchanged. */
(()=>{
 'use strict';
 if(window.MoshPwa)return;
 const standalone=()=>window.matchMedia('(display-mode: standalone)').matches||window.matchMedia('(display-mode: minimal-ui)').matches||navigator.standalone===true;
 const ios=()=>/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 const english=()=>document.documentElement.lang==='en';
 const label=(el,ar,en)=>{const key=english()?en:ar;if(el.dataset.pwaLabel===key)return;el.dataset.pwaLabel=key;if(window.MoshLanguage)window.MoshLanguage.setText(el,ar,en);else el.textContent=key;};
 let promptEvent=null,installed=standalone(),busy=false,registration=null;
 function paint(){
  for(const button of document.querySelectorAll('[data-mosh-install]')){
   button.hidden=installed||standalone();button.disabled=busy;
   const bar=button.closest('.mosh-install-bar');if(bar)bar.hidden=button.hidden;
   label(button,'تثبيت التطبيق','Install app');
  }
 }
 function help(message){
  let dialog=document.getElementById('moshInstallHelp');
  if(!dialog){
   dialog=document.createElement('dialog');dialog.id='moshInstallHelp';dialog.className='mosh-install-help';
   const heading=document.createElement('h2');heading.id='moshInstallTitle';
   const text=document.createElement('p');text.dataset.installHelp='';
   const close=document.createElement('button');close.type='button';close.className='btn r35-ui-navigation';
   close.addEventListener('click',()=>dialog.close());dialog.setAttribute('aria-labelledby',heading.id);
   dialog.append(heading,text,close);document.body.append(dialog);
   dialog.addEventListener('click',event=>{if(event.target===dialog){const rect=dialog.getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)dialog.close();}});
  }
  label(dialog.querySelector('h2'),'تثبيت MOSH ERP','Install MOSH ERP');
  const steps=message||(ios()
   ?['من قائمة المشاركة في المتصفح، اختَر «إضافة إلى الشاشة الرئيسية»، ثم «إضافة».','Open the browser Share menu, choose “Add to Home Screen”, then “Add”.']
   :['من قائمة المتصفح، اختَر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية». على الكمبيوتر افتح الموقع في Chrome أو Edge وابحث عن رمز التثبيت بجانب العنوان.','From the browser menu, choose “Install app” or “Add to Home Screen”. On a computer, open the site in Chrome or Edge and look for the install icon in the address bar.']);
  label(dialog.querySelector('[data-install-help]'),...steps);label(dialog.querySelector('button'),'حسناً','OK');
  if(!dialog.open)dialog.showModal();
 }
 async function install(){
  if(busy||installed||standalone())return;
  if(!window.isSecureContext)return help(['التثبيت يحتاج رابط الموقع الآمن HTTPS.','Installation requires the secure HTTPS site.']);
  if(ios()||!promptEvent)return help();
  const event=promptEvent;promptEvent=null;busy=true;paint();
  try{
   await event.prompt();
   // Only the appinstalled event or standalone mode confirms an installation.
   await event.userChoice;
  }catch(_){help(['تعذّر فتح نافذة التثبيت. جرّب التثبيت من قائمة المتصفح.','Could not open the install prompt. Try installing from the browser menu.']);}
  finally{busy=false;paint();}
 }
 function register(){
  if(registration||!window.isSecureContext||!navigator.serviceWorker)return registration;
  const scope=new URL('./',document.baseURI);
  registration=navigator.serviceWorker.register(new URL('mosh-push-sw.js',scope).href,{scope:scope.href,updateViaCache:'none'})
   .catch(()=>{registration=null;});
  return registration;
 }
 window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();promptEvent=event;paint();});
 window.addEventListener('appinstalled',()=>{installed=true;promptEvent=null;document.getElementById('moshInstallHelp')?.close();paint();});
 window.matchMedia('(display-mode: standalone)').addEventListener('change',()=>{installed=standalone();paint();});
 document.addEventListener('click',event=>{if(event.target.closest('[data-mosh-install]')){event.preventDefault();install();}});
 // Dashboard is loaded on demand, so repaint after navigation and language changes.
 ['mosh:ui-ready','mosh:page-mounted','mosh:interface-language','mosh:permissions-applied'].forEach(name=>document.addEventListener(name,paint));
 const ready=()=>{
  paint();
  if(window.requestIdleCallback)requestIdleCallback(register,{timeout:5000});else setTimeout(register,1000);
 };
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ready,{once:true});else ready();
 window.MoshPwa={install,refresh:paint};
})();
