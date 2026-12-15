/* R35 branding. Authoritative saved configuration; authenticated reads, permission-checked writes. */
(function(){'use strict';
if(window.MoshBranding35)return;
const $=(q,r=document)=>r?.querySelector(q);let value=null,readJob=null,controller=null,epoch=0,openSeq=0;
const actor=()=>String(window.MoshApi?.user?.id||'');
const canEdit=()=>!!(window.MoshAuth37?.can('systemCustomization')||window.MoshAuth37?.can('appearanceSettings'));
const hasSavedBranding=branding=>Boolean(branding?._version||branding?.mode==='image');
function draw(){const logo=$('#appLogo');if(!logo)return;
 const defaultLogo=$('#sidebarDefaultLogo');
 if(defaultLogo){
  defaultLogo.hidden=hasSavedBranding(value);
  logo.hidden=!defaultLogo.hidden;
 }
 if(value?.mode==='image'&&/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(value.image||'')){
  if(logo.dataset.r35Image===value.image)return;logo.replaceChildren();logo.classList.add('r35-image-logo');logo.dataset.r35Image=value.image;
  const img=document.createElement('img');img.src=value.image;img.alt=(()=>{try{return state.systemSettings?.companyName||'MOSH GROUP';}catch(_){return 'MOSH GROUP';}})();
  logo.append(img);
 }else {const old=logo.classList.contains('r35-image-logo');logo.classList.remove('r35-image-logo');delete logo.dataset.r35Image;if(old&&typeof originalRender==='function'){try{originalRender(state.systemSettings?.appName||'MOSH ERP');}catch(_){originalRender('MOSH ERP');}}}
}
const originalRender=window.renderAppLogo;
if(typeof originalRender==='function')window.renderAppLogo=function(...args){originalRender.apply(this,args);const logo=$('#appLogo');if(logo)delete logo.dataset.r35Image;draw();};
async function load(force=false){if(!actor())return;if(readJob&&!force)return readJob;
 if(force){controller?.abort();epoch++;}const turn=epoch,user=actor();controller=new AbortController();
 const job=window.MoshApi.request('/ui/branding',{signal:controller.signal}).then(v=>{if(turn===epoch&&user===actor()){value=v;draw();}return v;});readJob=job;
 try{return await job;}finally{if(readJob===job)readJob=null;}
}
function install(){const settings=$('#systemSettingsModal');if(!settings)return;let box=$('#r35BrandSettings',settings);
 if(!box){box=document.createElement('div');box.className='settings-section';box.id='r35BrandSettings';const text=document.createElement('b');window.MoshLanguage ? window.MoshLanguage.setText(text,'هوية النظام والشعار') : (text.textContent='هوية النظام والشعار');const p=document.createElement('p');p.className='muted';window.MoshLanguage ? window.MoshLanguage.setText(p,'اسم مكتوب أو صورة شعار الشركة.','Show the company name or logo.') : (p.textContent='اسم مكتوب أو صورة شعار الشركة.');const button=document.createElement('button');button.type='button';button.className='btn r35-ui-navigation';window.MoshLanguage ? window.MoshLanguage.setText(button,'تغيير الشعار') : (button.textContent='تغيير الشعار');button.onclick=open;box.append(text,p,button);(settings.querySelector('.system-settings-head')||settings.firstElementChild)?.after(box);}
 box.hidden=!canEdit();
}
async function open(){if(!canEdit())return;const user=actor(),sequence=++openSeq;
 try{const saved=await load(true);if(user!==actor()||sequence!==openSeq||!saved)return;
 const U=window.Mosh34,d=U.dialog('r35Branding',(window.MoshLanguage?window.MoshLanguage.uiCaption('هوية النظام والشعار',"Company Identity and Logo"):('هوية النظام والشعار')),`<form id="r35BrandForm"><div class="r35-brand-grid"><label><span data-mosh-language-label="Brand display"><span data-mosh-arabic-source>طريقة العرض</span></span><select name="mode"><option value="text" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;System name&quot;]}">اسم النظام كتابة</option><option value="image" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Company logo&quot;]}">صورة شعار الشركة</option></select></label><label><span data-mosh-language-label="Select a logo image"><span data-mosh-arabic-source>اختيار صورة الشعار</span></span><input type="file" accept="image/png,image/jpeg,image/webp" name="logo"></label><div class="r35-brand-preview"></div><div class="r35-brand-note"><span data-mosh-language-label="PNG, JPEG, or WebP up to 2 MB and 4,096 pixels. The image is displayed without cropping or stretching. Employees see the new logo after you save."><span data-mosh-arabic-source>PNG أو JPEG أو WebP حتى 2 ميغابايت وأبعاد 4096 بكسل. الشعار لا يُقصّ ولا يُمدّد، ولا يتغير على أجهزة الموظفين قبل الحفظ.</span></span></div><div class="r35-brand-error" role="alert"></div></div><footer class="r35-brand-actions"><button type="submit" class="btn primary"><span data-mosh-language-label="Save logo"><span data-mosh-arabic-source>حفظ الشعار</span></span></button><button type="button" class="btn" data-brand-remove><span data-mosh-language-label="Remove logo and show the system name"><span data-mosh-arabic-source>حذف الصورة والرجوع للنص</span></span></button><button type="button" class="btn" data-brand-close><span data-mosh-language-label="Cancel"><span data-mosh-arabic-source>إلغاء</span></span></button></footer></form>`,true);d.classList.add('r35-brand-dialog');
 const form=$('#r35BrandForm',d),select=$('[name=mode]',form),input=$('[name=logo]',form),error=$('.r35-brand-error',form),target=$('.r35-brand-preview',form);let image=saved.image||null,remove=false,busy=false,selection=0;
 const defaultImage=hasSavedBranding(saved)?null:$('#sidebarDefaultLogo')?.getAttribute('src');
 select.value=defaultImage?'image':saved.mode;
 const paint=()=>{const previewImage=image||(!remove?defaultImage:null);target.replaceChildren();if(select.value==='image'&&previewImage){const img=document.createElement('img');img.src=previewImage;if(window.MoshLanguage)window.MoshLanguage.setAttribute(img,'alt','معاينة الشعار','Logo preview');else img.alt='معاينة الشعار';target.append(img);}else target.textContent=(()=>{try{return state.systemSettings?.appName||'MOSH ERP';}catch(_){return 'MOSH ERP';}})();};paint();
 select.onchange=paint;$('[data-brand-close]',form).onclick=()=>{if(!busy)U.close('r35Branding');};$('[data-brand-remove]',form).onclick=()=>{selection++;image=null;remove=true;select.value='text';input.value='';paint();};
 input.onchange=()=>{const file=input.files?.[0],serial=++selection;if(!file)return;error.textContent='';if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>2097152){window.MoshLanguage ? window.MoshLanguage.setText(error,'اختر PNG أو JPEG أو WebP لا يتجاوز 2 ميغابايت.') : (error.textContent='اختر PNG أو JPEG أو WebP لا يتجاوز 2 ميغابايت.');input.value='';return;}
 const reader=new FileReader();reader.onload=()=>{if(serial!==selection||!d.isConnected||user!==actor())return;image=String(reader.result);remove=false;select.value='image';paint();};reader.onerror=()=>{window.MoshLanguage ? window.MoshLanguage.setText(error,'تعذرت قراءة الصورة.') : (error.textContent='تعذرت قراءة الصورة.');};reader.readAsDataURL(file);};
 form.onsubmit=async ev=>{ev.preventDefault();if(busy||!form.reportValidity())return;error.textContent='';if(user!==actor()){window.MoshLanguage ? window.MoshLanguage.setText(error,'تغير حساب الدخول؛ أعد فتح النافذة.') : (error.textContent='تغير حساب الدخول؛ أعد فتح النافذة.');return;}if(select.value==='image'&&!image){if(defaultImage&&!remove){U.close('r35Branding');return;}window.MoshLanguage ? window.MoshLanguage.setText(error,'اختر صورة شعار أولاً.') : (error.textContent='اختر صورة شعار أولاً.');return;}
 const body={mode:select.value,image:remove?null:(image===saved.image?null:image),remove,_version:saved._version};busy=true;U.busy(d,true);
 try{const updated=await window.MoshApi.request('/ui/branding',{method:'PUT',body});if(user!==actor())return;controller?.abort();epoch++;readJob=null;value=updated;draw();U.busy(d,false);U.close('r35Branding');window.MoshUI19.toast('تم حفظ الشعار على الخادم.');}
 catch(e){U.busy(d,false);const message=e.message||'تعذر حفظ الشعار.';if(window.MoshLanguage)window.MoshLanguage.setText(error,message);else error.textContent=message;}finally{busy=false;}
 };
 }catch(e){window.MoshApi?.showError?.(e);}
}
function clear(){epoch++;openSeq++;controller?.abort();readJob=null;value=null;draw();window.Mosh34?.close?.('r35Branding');}
function start(){install();load().catch(()=>{});}
for(const e of ['mosh:logout-complete','mosh:session-expired'])document.addEventListener(e,clear);
document.addEventListener('mosh:r19-ready',start,{once:true});document.addEventListener('mosh:refreshed',()=>{install();load(true).catch(()=>{});});
document.addEventListener('click',e=>{if(e.target.closest('#systemSettingsBtn'))install();},true);
window.MoshBranding35={open,load,draw};if(window.MoshApi?.user&&window.MoshAuth37)start();
})();
