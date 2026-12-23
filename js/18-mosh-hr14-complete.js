(function(){const s=document.createElement("style");s.id="mosh-hr14-css";s.textContent="/* Scoped HR additions; existing department pages are unchanged. */\n.m14{font-family:inherit;color:var(--text,#eee);line-height:1.7;font-size:14px;min-width:0}\n.m14 [hidden]{display:none!important}.m14 h3,.m14 h4{margin:0 0 8px}.m14 p{margin:4px 0 14px;color:#adb4ba}.m14 .muted,.m14 small{color:#a9b1b8}.m14-head{display:flex;justify-content:space-between;align-items:center;gap:12px;margin:0 0 16px}.m14-head strong{font-size:18px;color:#ecdfbd}\n.m14-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}.m14-grid label{display:block;font-size:13px;color:#e4e2db}.m14-grid input,.m14-grid select,.m14-grid textarea{width:100%;min-width:0;min-height:42px;display:block;padding:8px 11px;border:1px solid #3e484e;border-radius:8px;background:#0d1216;color:#efeee9;font:inherit;box-sizing:border-box;margin-top:5px}.m14-grid textarea{min-height:95px;resize:vertical}.m14-full{grid-column:1/-1}.m14 .btn{min-height:37px;font:inherit;font-size:13px;padding:7px 13px;border-radius:8px}.m14-actions{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:14px}.m14-actions .muted{font-size:12px}.m14 input:focus-visible,.m14 textarea:focus-visible,.m14 button:focus-visible,.m14 a:focus-visible,.m14 select:focus-visible{outline:2px solid #d6b972;outline-offset:2px}\n.m14-fold{border:1px solid #30393f;border-radius:11px;margin:14px 0;background:#10161a;overflow:hidden}.m14-fold>summary{padding:12px 15px;cursor:pointer;list-style:none;display:flex;justify-content:space-between;align-items:center;font-weight:600;gap:10px}.m14-fold>summary::-webkit-details-marker{display:none}.m14-fold>summary:after{content:'+';font:20px Arial;color:#d6bc80}.m14-fold[open]>summary:after{content:'−'}.m14-fold>div{padding:15px;border-top:1px solid #30393f;min-width:0}.m14-fold>summary small{font-weight:400;font-size:12px;margin-inline-start:auto}.m14-tablewrap{width:100%;overflow:auto;max-height:410px;scrollbar-width:thin}.m14 table{border-collapse:collapse;width:100%;font-size:13px}.m14 th,.m14 td{padding:10px 12px;text-align:right;border-bottom:1px solid #2b3339;vertical-align:middle}.m14 th{background:#192126;color:#cfd3d4;font-weight:600;position:sticky;top:0}.m14 td small{display:block}.m14-empty{padding:22px;text-align:center;background:#0c1114;border-radius:9px;color:#a8b0b6}.m14-tag{display:inline-block;font-size:12px;padding:2px 8px;border:1px solid #53614e;border-radius:6px;color:#b3d4b4}.m14-tag.pending{border-color:#6e5d37;color:#decb99}.m14-tag.warn{border-color:#74474a;color:#ebafb4}.m14-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:14px 0}.m14-kpi{padding:14px;border:1px solid #343e44;border-radius:10px;background:#11181c}.m14-kpi b{display:block;font:600 24px Arial;margin-top:8px;color:#e5d4a5}.m14-kpi span{font-size:12px;color:#c8cdd0}.m14-note{padding:11px 14px;border:1px solid #495340;border-radius:8px;background:#142018;color:#c5d9b9;white-space:pre-line;margin:12px 0}.m14-note.error{color:#efb4b9;border-color:#71474c;background:#25181c}.m14-note.info{background:#182128;border-color:#3a4b55;color:#bccdd8}.m14-assets{display:grid;gap:10px}.m14-asset{border:1px solid #354047;border-radius:9px;padding:12px;background:#0e1418}.m14-asset-head{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px}.m14-asset-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}.m14-danger{color:#e7a6ae!important;border-color:#6c4248!important}.m14-footer-note{color:#a7b0b6;font-size:12px;margin:12px 0}.m14-pending-bar{margin:10px 0;padding:8px 12px;background:#272219;color:#e8d193;border:1px solid #665634;border-radius:8px;font-size:13px}\n.m14-modal-back{position:fixed;inset:0;z-index:2147483000;background:#000b;display:flex;align-items:center;justify-content:center;padding:18px;box-sizing:border-box;direction:rtl}.m14-modal{background:#11181c;border:1px solid #4b5357;border-radius:15px;max-height:92vh;width:580px;max-width:100%;display:flex;flex-direction:column;box-shadow:0 20px 80px #0009}.m14-modal.wide{width:1000px}.m14-modal>header{padding:18px 22px;border-bottom:1px solid #343e45;display:flex;justify-content:space-between;gap:12px;align-items:center}.m14-modal>header h3{margin:0}.m14-modal-body{padding:20px 22px;overflow:auto;min-height:0}.m14-modal>footer{padding:14px 22px;border-top:1px solid #343e45;display:flex;flex-wrap:wrap;gap:10px}.m14-modal .m14-close{padding:0;background:none;border:0;color:#ddd;font:26px Arial;cursor:pointer}.m14-sign-grid{display:grid;grid-template-columns:1fr 1fr;gap:16px}.m14-sign-box{border:1px solid #39444b;border-radius:10px;padding:12px}.m14-sign-box canvas{width:100%;height:120px;background:#fff;border-radius:7px;touch-action:none;cursor:crosshair;display:block}.m14-sign-box input{width:100%;box-sizing:border-box;margin:8px 0;padding:9px;background:#0c1114;border:1px solid #485058;border-radius:6px;color:#eee}.m14-preview{background:white;color:#191919;padding:28px;direction:rtl;line-height:1.95;font-size:15px;font-family:Arial,sans-serif}.m14-preview h1{font-size:23px;margin:0}.m14-preview h2{font-size:17px;border-bottom:1px solid #aaa;padding-bottom:5px;margin-top:20px}.m14-preview table{width:100%;border-collapse:collapse;font-size:13px}.m14-preview th,.m14-preview td{border:1px solid #ccc;padding:7px;text-align:right;position:static;background:white;color:#222}.m14-preview p{color:#222;white-space:pre-wrap}.m14-preview header{display:flex;justify-content:space-between;align-items:start;gap:20px}.m14-preview .m14-sign-svg{width:100%;height:85px}.m14-preview .m14-contract-signs{display:grid;grid-template-columns:1fr 1fr;gap:35px;break-inside:avoid}.m14-toast{position:fixed;bottom:24px;left:24px;max-width:450px;background:#182b22;color:#daf2df;border:1px solid #5a8869;padding:15px 22px;border-radius:10px;z-index:2147483002;box-shadow:0 8px 35px #0007;direction:rtl;white-space:pre-line;font:14px/1.7 Arial}.m14-toast.error{background:#311d22;border-color:#a16670;color:#ffe0e5}\n/* Stable day/month/year display. ISO value stays on the original date input. */\n.m14-date{position:relative;display:flex!important;align-items:center;gap:0;min-width:0;width:100%;box-sizing:border-box;direction:ltr}.m14-date>.m14-date-text{width:100%!important;min-width:0!important;padding-inline:10px 42px!important;direction:ltr!important;text-align:left!important;unicode-bidi:isolate;font-family:Arial,sans-serif!important;letter-spacing:.3px;margin:0!important}.m14-date>.m14-native-date{position:absolute!important;right:0!important;width:36px!important;min-width:0!important;height:100%!important;opacity:0;pointer-events:none!important;padding:0!important;border:0!important;z-index:0}.m14-date>.m14-date-picker{position:absolute;right:3px;top:3px;bottom:3px;width:33px;padding:0!important;background:transparent!important;border:0!important;color:#c9b278!important;min-height:0!important;cursor:pointer;display:grid;place-items:center;z-index:1}.m14-date-picker svg{width:18px;height:18px}.m14-date [aria-invalid=true]{border-color:#d6818d!important}.m14-date+.m14-date-error{font-size:11px;color:#e69da8;margin-top:4px;display:block}input[type=time],input[type=datetime-local],input[type=month]{direction:ltr!important;text-align:left!important;unicode-bidi:isolate;color-scheme:dark}input[type=date]::-webkit-calendar-picker-indicator,input[type=time]::-webkit-calendar-picker-indicator{opacity:.8}\n@media(max-width:760px){.m14-grid,.m14-sign-grid{grid-template-columns:1fr}.m14-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.m14-asset-grid{grid-template-columns:1fr}.m14-modal-back{padding:8px}.m14-modal>header,.m14-modal-body,.m14-modal>footer{padding:13px}.m14-head{flex-wrap:wrap}.m14-preview{padding:15px;font-size:13px}.m14-toast{left:10px;right:10px;bottom:10px}.m14-fold>summary{flex-wrap:wrap}}\n\n.m14-head>div{min-width:0}.m14-head strong{display:block;overflow-wrap:anywhere}.m14-kpi b{overflow-wrap:anywhere;font-size:22px}.m14-modal [disabled]{opacity:.8}\n";document.head.append(s);})();
/* HR v14: explicit employee records, contract workspace and reliable UI feedback. */
(function(){
'use strict';
const hr=document.getElementById('hrApp');if(!hr)return;
const Q=id=>document.getElementById(id), A=v=>Array.isArray(v)?v.filter(Boolean):[], E=v=>esc(String(v??'')), clone=v=>JSON.parse(JSON.stringify(v)), now=()=>new Date().toISOString(), today=()=>typeof hrLeaveToday==='function'?hrLeaveToday(window.MoshApi?.serverNow?.()):hrTodayIso(), uid=p=>p+'/'+(crypto.randomUUID?.()||Date.now()+'_'+Math.random().toString(36).slice(2));
const value=id=>String(Q(id)?.value??'').trim(), num=(n,f=0)=>Number.isFinite(Number(n))?Number(n):f, round=n=>Math.round((n+Number.EPSILON)*100)/100;
const caption14=(text,english)=>window.MoshLanguage?.markup(text,english)??E(text);
const label14=text=>window.MoshLanguage?.markup(text)??text;
const attr14=(attr,text)=>window.MoshLanguage?.translatedAttributes(attr,text,text)??'';
const option14=(text,english)=>window.MoshLanguage?.translatedAttributes('label',text,null,english)??'';
const translated14=text=>window.MoshLanguage?.translation(text)??text;
const measure14=(number,unit)=>caption14(number+' '+unit,number+' '+translated14(unit));
const count14=count=>{const match=/^(\d+) (سجل|عقد|مهمة|تقييم)$/.exec(count);if(!match)return caption14(count);const unit={سجل:'record',عقد:'contract',مهمة:'task',تقييم:'evaluation'}[match[2]];return caption14(count,match[1]+' '+unit+(Number(match[1])===1?'':'s'));};
const btn=(text,action,arg='',cls='')=>'<button type="button" class="btn '+cls+'" data-m14="'+action+'" data-arg="'+E(arg)+'">'+label14(text)+'</button>';
const input=(label,id,v='',type='text',attrs='')=>'<label>'+label14(label)+'<input id="'+id+'" type="'+type+'" value="'+E(v)+'" '+attrs+'></label>';
const select=(label,id,options,v='')=>'<label>'+label14(label)+'<select id="'+id+'">'+options.map(x=>{const z=Array.isArray(x)?x:[x,x];return '<option value="'+E(z[0])+'"'+(String(z[0])===String(v)?' selected':'')+(id!=='m14ContractEmployee'||!z[0]||z[2]?option14(z[1],z[2]):'')+'>'+E(z[1])+'</option>';}).join('')+'</select></label>';
const textArea=(label,id,v='')=>'<label class="m14-full">'+label14(label)+'<textarea id="'+id+'" rows="5">'+E(v)+'</textarea></label>';
const tag=(s,label)=>'<span class="m14-tag '+(s==='pending'?'pending':['cancelled','rejected'].includes(s)?'warn':'')+'">'+caption14(label||({approved:'معتمدة',pending:'بانتظار الموافقة',cancelled:'ملغاة',rejected:'مرفوضة'}[s]||s))+'</span>';
const fold=(id,title,body,count='',open=false)=>'<details class="m14-fold" id="'+id+'" '+(open?'open':'')+'><summary>'+label14(title)+(count!==''?'<small>'+count14(count)+'</small>':'')+'</summary><div>'+body+'</div></details>';
const table=(heads,rows,empty='لا توجد سجلات بعد.')=>rows?'<div class="m14-tablewrap"><table><thead><tr>'+heads.map(h=>'<th>'+label14(h)+'</th>').join('')+'</tr></thead><tbody>'+rows+'</tbody></table></div>':'<div class="m14-empty">'+label14(empty)+'</div>';
const kpi=(label,v,sub='',valueHtml='')=>'<div class="m14-kpi"><span>'+label14(label)+'</span><b>'+(valueHtml||E(v))+'</b>'+(sub?'<small>'+label14(sub)+'</small>':'')+'</div>';
const name=()=>typeof currentUserDisplayName==='function'?currentUserDisplayName():'المستخدم';
function toast(msg,error=false){Q('m14Toast')?.remove();const e=document.createElement('div');e.id='m14Toast';e.className='m14-toast'+(error?' error':'');e.setAttribute('role',error?'alert':'status');if(window.MoshLanguage)window.MoshLanguage.setText(e,msg);else e.textContent=msg;document.body.append(e);setTimeout(()=>e.remove(),error?12000:6000);}
function closeModal(){Q('m14Modal')?.remove();}
function modal(title,body,footer='',wide=false){closeModal();const d=document.createElement('div');d.id='m14Modal';d.className='m14-modal-back';d.innerHTML='<section class="m14 m14-modal '+(wide?'wide':'')+'" role="dialog" aria-modal="true" aria-label="'+E(title)+'"'+attr14('aria-label',title)+'><header><h3>'+caption14(title)+'</h3><button class="m14-close" type="button" data-m14="close" aria-label="إغلاق" data-mosh-language-attributes="{&quot;aria-label&quot;:[&quot;إغلاق&quot;,&quot;Close&quot;]}">×</button></header><div class="m14-modal-body">'+body+'</div><footer>'+footer+btn('إغلاق','close')+'</footer></section>';document.body.append(d);dates(d);setTimeout(()=>d.querySelector('input,button')?.focus(),20);}
function ask(msg){return new Promise(resolve=>{const d=document.createElement('div');d.className='m14-modal-back';d.id='m14Confirm';d.innerHTML='<section class="m14 m14-modal" role="alertdialog" aria-modal="true" aria-label="تأكيد الإجراء" data-mosh-language-attributes="{&quot;aria-label&quot;:[&quot;تأكيد الإجراء&quot;,&quot;Confirm Action&quot;]}"><header><h3><span data-mosh-language-label="Confirm Action"><span data-mosh-arabic-source>تأكيد الإجراء</span></span></h3></header><div class="m14-modal-body" style="white-space:pre-wrap">'+caption14(msg)+'</div><footer><button type="button" class="btn primary" data-answer="yes"><span data-mosh-language-label="Confirm"><span data-mosh-arabic-source>تأكيد</span></span></button><button type="button" class="btn" data-answer="no"><span data-mosh-language-label="Cancel"><span data-mosh-arabic-source>إلغاء</span></span></button></footer></section>';document.body.append(d);d.querySelector('[data-answer=no]').focus();d.onclick=e=>{const b=e.target.closest('[data-answer]');if(b){d.remove();resolve(b.dataset.answer==='yes');}};d.onkeydown=e=>{if(e.key==='Escape'){d.remove();resolve(false);}if(e.key==='Tab'){const bs=[...d.querySelectorAll('button')],i=bs.indexOf(document.activeElement);e.preventDefault();bs[(i+(e.shiftKey?-1:1)+bs.length)%bs.length].focus();}};});}
async function transaction(change,message='تم الحفظ بنجاح.'){const snap=JSON.stringify(state),last=typeof lastSavedStateRaw==='string'?lastSavedStateRaw:null;try{change();await save();toast(message);return true;}catch(e){if(!e?.rejectedBatchRestored){state=JSON.parse(snap);if(last!==null)lastSavedStateRaw=last;}toast('لم يتم الحفظ. لم نعتمد التغيير. '+(e.name==='QuotaExceededError'?'مساحة التخزين ممتلئة.':String(e.message||e)),true);return false;}}
function manage(){const r=getCurrentRole?.(),id=r?.id||'',p=A(state.staffProfiles).find(x=>x.name===name());return ['app_programmer','admin','administrator','executive'].includes(id)||!!r?.permissions?.manageUsers||!!p&&(p.department==='الموارد البشرية'&&p.isManager||getDepartmentManager('الموارد البشرية')?.id===p.id);}
function permitted(){if(manage())return true;toast('هذه العملية لمدير الموارد البشرية أو الإدارة.',true);return false;}
const iso=s=>/^\d{4}-\d{2}-\d{2}$/.test(s||'')&&Number.isFinite(Date.parse(s+'T12:00:00Z'))&&new Date(s+'T12:00:00Z').toISOString().slice(0,10)===s;
const stamp=s=>iso(String(s||'').slice(0,10))?String(s).slice(0,10).split('-').reverse().join(' / '):s||'—';
const D=s=>iso(s)?new Date(s+'T12:00:00Z'):null, di=d=>d.toISOString().slice(0,10), difference=(a,b)=>Math.round((D(b)-D(a))/86400000);
function addMonths(s,n){const d=D(s);if(!d)return '';const day=d.getUTCDate();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+n);const last=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();d.setUTCDate(Math.min(day,last));return di(d);}
function monthsBetween(s,to){if(!iso(s)||!iso(to)||s>to)return 0;const a=D(s),b=D(to);let m=(b.getUTCFullYear()-a.getUTCFullYear())*12+b.getUTCMonth()-a.getUTCMonth();if(addMonths(s,m)>to)m--;m=Math.max(0,m);const lower=addMonths(s,m),upper=addMonths(s,m+1);return m+Math.max(0,difference(lower,to))/Math.max(1,difference(lower,upper));}
// Keep ISO storage intact; presentation uses unambiguous DD / MM / YYYY.
function parseDisplay(s){s=String(s||'').trim().replace(/[٠-٩]/g,c=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(c))).replace(/[۰-۹]/g,c=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c)));if(!s)return '';if(iso(s))return s;const m=s.match(/^(\d{1,2})\s*[\/.\-]\s*(\d{1,2})\s*[\/.\-]\s*(\d{4})$/);if(!m)return null;const d=m[3]+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0');return iso(d)?d:null;}
function formatMobileLeaveDate(input,event){
  if(!window.matchMedia('(hover: none) and (pointer: coarse)').matches||event.isComposing||event.inputType?.startsWith('delete'))return;
  const normalize=value=>value.replace(/[٠-٩]/g,c=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(c))).replace(/[۰-۹]/g,c=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c))).replace(/\/{2,}/g,'/');
  let value=normalize(input.value);
  if(!/^[\d\s/.\-]*$/.test(value))return;
  let caret=normalize(input.value.slice(0,input.selectionStart??input.value.length)).length;
  // Keep explicit day/month groups and pasted ISO dates intact.
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value)&&!/^\d\s*[/.\-]/.test(value)&&value.split(/[/.\-]/).length<3){
    const digits=value.replace(/\D/g,'');
    if(digits.length<=8){
      const before=value.slice(0,caret).replace(/\D/g,'').length;
      value=digits.slice(0,2)+(digits.length>=2?'/'+digits.slice(2,4):'')+(digits.length>=4?'/'+digits.slice(4):'');
      caret=Math.min(before+(before>=2?1:0)+(before>=4?1:0),value.length);
    }
  }
  if(value!==input.value){input.value=value;input.setSelectionRange(caret,caret);}
}
function dates(root=document){root.querySelectorAll('input[type=date]:not([data-m14-date-ready])').forEach(o=>{if(o.closest('[data-m14-skip-dates]'))return;o.dataset.m14DateReady='1';const w=document.createElement('span');w.className='m14-date';o.before(w);w.append(o);o.classList.add('m14-native-date');o.tabIndex=-1;const t=document.createElement('input');t.type='text';t.className='m14-date-text';const dateFormat='يوم / شهر / سنة';const dateLabel=o.labels?.[0]?.textContent.trim()||'التاريخ';const dateAriaLabel=dateLabel+' · '+dateFormat;t.inputMode='numeric';t.dir='ltr';t.autocomplete='off';t.value=o.value?stamp(o.value):'';t.disabled=o.disabled;t.readOnly=o.readOnly;const language=window.MoshLanguage;if(language){language.setAttribute(t,'placeholder',dateFormat,'DD / MM / YYYY');language.setAttribute(t,'aria-label',dateAriaLabel,language.translation(dateLabel)+' · DD / MM / YYYY');}else{(window.MoshLanguage?window.MoshLanguage.writeUiAttribute(t,"placeholder",window.MoshLanguage.uiCaption(dateFormat)):(t.placeholder=dateFormat));t.setAttribute('aria-label',dateAriaLabel);}const b=document.createElement('button');b.type='button';b.className='m14-date-picker';if(language)language.setAttribute(b,'aria-label','اختيار التاريخ من التقويم','Choose date from calendar');else (window.MoshLanguage?window.MoshLanguage.writeUiAttribute(b,'aria-label',window.MoshLanguage.uiCaption('اختيار التاريخ من التقويم',"Select a date from the calendar")):(b.setAttribute('aria-label','اختيار التاريخ من التقويم')));b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 2v6m10-6v6M3 11h18"/></svg>';w.append(t,b);const sync=()=>{t.value=o.value?stamp(o.value):'';t.removeAttribute('aria-invalid');t.setCustomValidity('');w.nextElementSibling?.matches('.m14-date-error')&&w.nextElementSibling.remove();};const commit=()=>{const v=parseDisplay(t.value);if(v===null||v&&((o.min&&v<o.min)||(o.max&&v>o.max))){const message=v&&o.hasAttribute('data-hr-leave-date')&&o.min&&v<o.min?'اختر تاريخ إجازة من اليوم فما بعد.':'أدخل تاريخاً صحيحاً بصيغة يوم / شهر / سنة.';t.setAttribute('aria-invalid','true');t.setCustomValidity((window.MoshLanguage?window.MoshLanguage.uiPlain(((language?.english(message))??(window.MoshLanguage.uiCaption(message)))):(language?.english(message) ?? message)));if(w.nextElementSibling?.matches('.m14-date-error'))(window.MoshLanguage?window.MoshLanguage.writeUiText(w.nextElementSibling,window.MoshLanguage.uiCaption(message),"textContent"):(w.nextElementSibling.textContent=message));else w.insertAdjacentHTML('afterend','<small class="m14-date-error">'+(language?.markup(message) ?? E(message))+'</small>');return false;}t.removeAttribute('aria-invalid');t.setCustomValidity('');o.value=v;if(v)t.value=stamp(v);w.nextElementSibling?.matches('.m14-date-error')&&w.nextElementSibling.remove();o.dispatchEvent(new Event('input',{bubbles:true}));o.dispatchEvent(new Event('change',{bubbles:true}));return true;};if(o.hasAttribute('data-hr-leave-date'))t.addEventListener('input',event=>formatMobileLeaveDate(t,event));t.addEventListener('change',commit);t.addEventListener('blur',commit);o.addEventListener('input',sync);o.addEventListener('change',sync);t.addEventListener('keydown',e=>{if(e.key==='ArrowDown'&&e.altKey){e.preventDefault();b.click();}});b.onclick=()=>{if(o.disabled||o.readOnly)return;try{if(typeof o.showPicker==='function')o.showPicker();else throw Error();}catch(e){o.classList.remove('m14-native-date');o.style.width='100%';t.hidden=true;b.hidden=true;o.focus();}};w._m14={o,t,b,sync,commit,hasUncommittedValue:()=>t.value!==(o.value?stamp(o.value):'')};});}
function dateValid(root=document){let good=true;root.querySelectorAll('.m14-date').forEach(w=>{if(!w._m14||w._m14.o.disabled)return;if(w._m14.t.getAttribute('aria-invalid')==='true'){if(good)w._m14.t.focus();good=false;}});if(!good)toast('صحّح التاريخ المميز بالأحمر قبل الحفظ.',true);return good;}
let dateQueued=false;new MutationObserver(()=>{if(!dateQueued){dateQueued=true;requestAnimationFrame(()=>{dateQueued=false;dates();decorate();});}}).observe(document.body,{childList:true,subtree:true});
setInterval(()=>document.querySelectorAll('.m14-date').forEach(w=>{const x=w._m14;if(!x)return;x.t.disabled=x.b.disabled=x.o.disabled;x.t.readOnly=x.o.readOnly;if(document.activeElement!==x.t&&!x.t.hasAttribute('aria-invalid')&&x.t.value!==(x.o.value?stamp(x.o.value):''))x.sync();}),1200);
// Company-selected accrual, not a statement about statutory entitlement.
const oldBalance=window.hrLeaveBalance;
function leaveDays(r){if(r.type==='ساعية'||r.type==='hourly_leave')return r.deductAnnual?Math.max(0,num(r.hours)/Math.max(1,num(r.workdayHours,8))):0;return num(r.days)>0?num(r.days):iso(r.startDate)&&iso(r.endDate)?Math.max(0,difference(r.startDate,r.endDate)+1):0;}
function balance(p,type='annual',asOf=today()){if(type==='annual'&&window.MoshR29Model)return MoshR29Model.leave(p,Number(asOf.slice(0,4)),state.hrSettings||{},state.hrProRequests||[],asOf);if(type!=='annual')return oldBalance(p,type);const ent=Math.max(0,num(p?.annualLeaveDays??state.hrSettings?.annualLeaveDays,14)),hire=String(p?.hireDate||''),end=p?.employmentStatus==='resigned'&&iso(p.resignationDate)&&p.resignationDate<asOf?p.resignationDate:asOf;const valid=iso(hire)&&iso(end)&&hire<=end;const mode=p?.leaveAccrualCycle||state.hrSettings?.leaveAccrualCycle||'service';let start=hire;if(valid&&mode==='anniversary')start=addMonths(hire,Math.floor(monthsBetween(hire,end)/12)*12);const months=valid?monthsBetween(start,end):0,accrued=valid?months*ent/12:0;const records=A(p?.leaveRecords).filter(r=>!['cancelled','rejected','deleted'].includes(r.status)&&(!iso(r.startDate)||r.startDate>=start)&&['سنوية','annual_leave','ساعية','hourly_leave'].includes(r.type));const seen=new Set(records.map(r=>String(r.id)));let used=records.filter(r=>r.status==='approved').reduce((n,r)=>n+leaveDays(r),0),pending=records.filter(r=>r.status==='pending').reduce((n,r)=>n+leaveDays(r),0);A(state.hrProRequests).filter(r=>String(r.employeeId)===String(p?.id)&&r.status==='pending'&&r.type==='annual_leave'&&!seen.has(String(r.id))).forEach(r=>{if(iso(r.data?.startDate)&&iso(r.data?.endDate)&&r.data.startDate>=start)pending+=Math.max(0,difference(r.data.startDate,r.data.endDate)+1);});const opening=num(p?.leaveOpeningBalance),available=Math.max(0,accrued+opening-used-pending);return{entitlement:ent,accrued:round(accrued),used:round(used),pending:round(pending),available:round(available),future:round(Math.max(0,ent-(accrued%Math.max(1,ent)))),opening,months,valid,cycle:{start,end:mode==='anniversary'&&valid?di(new Date(D(addMonths(start,12)).getTime()-86400000)):end},mode,monthly:ent/12};}
window.hrLeaveBalance=balance;
let S=null;const oldForm=window.hrEmployeeFormHtml,oldSave=window.saveStaffProfile;
function session(p){const id=String(p?.id||'');if(!S||S.id!==id)S={id,base:clone(p||{}),assets:clone(employeeAssets(p).filter(a=>!linkedAsset(a))),documentSection:'documents',leave:clone(A(p?.leaveRecords)),attendance:clone(A(p?.attendanceRecords)),annual:p?.annualLeaveDays??state.hrSettings?.annualLeaveDays??14,cycle:p?.leaveAccrualCycle||state.hrSettings?.leaveAccrualCycle||'service',opening:p?.leaveOpeningBalance||0,changed:false,dirtyKinds:new Set(),leaveEdit:'',attEdit:''};return S;}
function draft(){if(!S)session(getStaffProfileById(hrStaffEditingId));return Object.assign({},S.base,{id:S.id,name:value('staffName')||S.base.name||'موظف جديد',employeeNo:S.base.employeeNo||nextStaffIdentity().employeeNo,department:value('staffDepartment')||S.base.department||'',hireDate:value('staffHireDate')||S.base.hireDate||'',jobTitle:value('staffJobTitle')||S.base.jobTitle||'',annualLeaveDays:num(S.annual,14),leaveAccrualCycle:S.cycle,leaveOpeningBalance:num(S.opening),assets:S.assets,leaveRecords:S.leave,attendanceRecords:S.attendance});}
function mark(kind){if(!S)return;S.changed=true;S.dirtyKinds.add(kind);const shell=hr.querySelector('.hr-profile-shell');if(shell&&!Q('m14Pending'))shell.querySelector('.hr-form-savebar')?.insertAdjacentHTML('beforebegin','<div id="m14Pending" class="m14-pending-bar"><span data-mosh-language-label="You have profile changes. Select Save and Close to apply them."><span data-mosh-arabic-source>لديك تغييرات في الملف. اضغط «حفظ وإغلاق» لاعتمادها.</span></span></div>');}
function pane(name,html){const el=hr.querySelector('.hr-profile-pane[data-pane="'+name+'"]');if(el){el.innerHTML=html;dates(el);}}
const assetTypes=['لابتوب','موبايل','سيارة','خط','بطاقة دخول','أخرى'];
const assetStatuses=['مسلمة','مستردة','تحتاج صيانة'];
const linkedAsset=asset=>['warehouse18','it31'].includes(asset.source)||Boolean(asset.movementId);
const returnedAsset=asset=>['مستردة','معادة'].includes(asset.status);
const assetSource=asset=>asset.source==='it31'?'تكنولوجيا المعلومات (IT)':asset.source==='warehouse18'||asset.movementId?'المخزن':'الموارد البشرية';

function employeeAssets(profile){
 const records=A(profile?.assets||profile?.custodies||profile?.custodyItems);
 if(records.length||!profile?.issuedAssets)return records;
 return [{id:'ASSET/LEGACY/'+profile.id,name:profile.issuedAssets,type:'أخرى',serial:'',status:'مسلمة',issuedDate:'',notes:'بيانات العهدة السابقة'}];
}
function canEditCustody(profile){
 return Boolean(window.MoshAuth37?.canModule('hr',profile?.id?'edit':'create'));
}
function custodyTable(assets){
 if(!assets.length)return '<div class="m14-empty"><span data-mosh-language-label="This employee has no recorded assets or liabilities."><span data-mosh-arabic-source>لا توجد ذمم مسجّلة لهذا الموظف.</span></span></div>';
 return table(['العهدة','الجهة المسلّمة','الرقم التسلسلي','تاريخ التسليم','الحالة'],assets.map(asset=>{
  const remaining=asset.quantity!=null&&!returnedAsset(asset)?'<small><span data-mosh-language-label="Remaining Quantity"><span data-mosh-arabic-source>الكمية المتبقية</span></span> '+E(asset.quantity)+'</small>':'';
  const condition=asset.status||'مسلمة';
  return '<tr><td><b>'+(asset.name||asset.title?E(asset.name||asset.title):caption14('عهدة'))+'</b><small>'+(!asset.type||assetTypes.includes(asset.type)?caption14(asset.type||'عهدة'):E(asset.type))+'</small>'+remaining+'</td>'+
   '<td>'+caption14(assetSource(asset))+'</td><td><bdi>'+E(asset.serial||asset.number||'—')+'</bdi></td>'+
   '<td><bdi>'+E(stamp(asset.issuedDate))+'</bdi></td><td>'+tag(condition)+'</td></tr>';
 }).join(''));
}
function custodyActions(profile){
 const permissions=window.MoshAuth37;
 const id=profile?.id;
 if(!id)return '';
 let actions=canEditCustody(profile)?btn('إدارة ذمم الموارد البشرية','custody-edit',id,'primary'):'';
 if(isStaffAssignable(profile)&&!profile.archivedAt){
  if(window.MoshIT31?.openEmployeeIssue&&['view','list','create','assign'].every(action=>permissions?.canModule('it',action))){
   actions+=btn('تسليم من IT','custody-it',id);
  }
  if(window.MoshOps18?.openEmployeeIssue&&permissions?.canModule('warehouses','view')&&window.MoshOps18.canStock()){
   actions+=btn('تسليم من المخزن','custody-warehouse',id);
  }
 }
 return actions;
}
function custodySummary(profile){
 return '<div class="m14"><div class="m14-head"><strong><span data-mosh-language-label="Employee equipment and assets"><span data-mosh-arabic-source>ذمم الموظف</span></span></strong>'+
  '<div class="m14-actions">'+custodyActions(profile)+'</div></div>'+custodyTable(employeeAssets(profile))+'</div>';
}

function assetHtml(profile){
 const editable=canEditCustody(profile);
 const managed=employeeAssets(profile).filter(linkedAsset);
 const actions=editable?btn('تسليم لابتوب','asset-add','لابتوب','primary')+
  btn('تسليم موبايل','asset-add','موبايل')+btn('إضافة عهدة أخرى','asset-add','أخرى'):'';
 const header='<div class="m14-head"><strong><span data-mosh-language-label="Employee equipment and assets"><span data-mosh-arabic-source>ذمم الموظف</span></span></strong><div class="m14-actions">'+actions+'</div></div>';
 if(!editable)return header+custodyTable([...S.assets,...managed]);
 const cards=S.assets.map((asset,index)=>{
  const type=asset.type||'أخرى',status=asset.status||'مسلمة';
  const types=assetTypes.includes(type)?assetTypes:[type,...assetTypes];
  const statuses=assetStatuses.includes(status)?assetStatuses:[status,...assetStatuses];
  return '<div class="m14-asset"><div class="m14-asset-head"><b><span data-mosh-language-label="Human Resources"><span data-mosh-arabic-source>الموارد البشرية</span></span></b>'+
   btn('حذف','asset-remove',String(index),'m14-danger')+'</div><div class="m14-grid m14-asset-grid">'+
   select('النوع','a14type'+index,types,type)+input('اسم الجهاز / وصف العهدة *','a14name'+index,asset.name||'')+
   input('الرقم التسلسلي / اللوحة','a14serial'+index,asset.serial||'')+input('تاريخ التسليم','a14date'+index,asset.issuedDate||'','date')+
   select('الحالة','a14status'+index,statuses,status)+input('ملاحظات','a14note'+index,asset.notes||'')+'</div></div>';
 }).join('');
 return header+(managed.length?custodyTable(managed):'')+
  (cards?'<p><span data-mosh-language-label="Enter the assigned asset details, then save the employee profile."><span data-mosh-arabic-source>أدخل بيانات العهدة ثم احفظ ملف الموظف.</span></span></p><div class="m14-assets">'+cards+'</div>':'')+
  (!managed.length&&!cards?custodyTable([]):'');
}
function documentSection(section,root=Q('m14EmployeeDocuments')){
 if(!S||!root)return;
 S.documentSection=section;
 for(const button of root.querySelectorAll('[data-m14="documents-section"]')){
  const selected=button.dataset.arg===section;
  button.classList.toggle('primary',selected);
  button.setAttribute('aria-pressed',String(selected));
 }
 for(const pane of root.querySelectorAll('[data-hr-file-section]'))pane.hidden=pane.dataset.hrFileSection!==section;
}
function editCustody(employeeId){
 if(!canEditCustody(getStaffProfileById(employeeId)))return;
 openStaffEmployeeForm(employeeId);
 if(String(hrStaffEditingId)!==String(employeeId))return;
 switchHrEmployeeTab('documents');
 documentSection('custody');
}
function renderAssets(){
 const host=Q('m14Assets');
 if(!host||!S)return;
 host.innerHTML=assetHtml(getStaffProfileById(S.id)||S.base);
 dates(host);
}
function collectAssets(){if(!S)return;S.assets.forEach((a,i)=>{if(Q('a14name'+i)){a.type=value('a14type'+i);a.name=value('a14name'+i);a.serial=value('a14serial'+i);a.issuedDate=value('a14date'+i);a.status=value('a14status'+i);a.notes=value('a14note'+i);}});}
function leaveHtml(p){session(p);const x=Q('staffName')?draft():Object.assign({},p||S.base,{leaveRecords:S.leave,hireDate:p?.hireDate||'',annualLeaveDays:S.annual,leaveAccrualCycle:S.cycle}),b=balance(x);return '<div class="m14" id="m14Leave"><div class="m14-head"><div><strong><span data-mosh-language-label="Leave"><span data-mosh-arabic-source>إجازات</span></span> '+E(x.name||'الموظف الجديد')+'</strong><p>'+E(x.employeeNo||'')+' <span data-mosh-language-label="Starting work:"><span data-mosh-arabic-source>· بدء العمل:</span></span> <bdi>'+E(stamp(x.hireDate))+'</bdi></p></div>'+btn('+ إجازة / إذن ساعي','leave-form','','primary')+'</div><div class="m14-kpis">'+kpi('المكتسب حتى اليوم',b.accrued,'يوم')+kpi('المستخدم',b.used,'يوم')+kpi('قيد الموافقة',b.pending,'يوم')+kpi('المتاح الآن',b.available,'يوم')+'</div><div class="m14-note info">'+(b.valid?caption14(b.entitlement+' يوم في السنة ÷ 12 = '+b.monthly.toFixed(2)+' يوم في الشهر. مدة الاستحقاق: '+b.months.toFixed(2)+' شهر.',b.entitlement+' days per year ÷ 12 = '+b.monthly.toFixed(2)+' days per month. Accrual period: '+b.months.toFixed(2)+' months.'):caption14('حدد تاريخ بدء العمل في «البيانات الوظيفية» لحساب الرصيد، ولا يُحسب رصيد افتراضي قبل التعيين.'))+'<br>'+caption14('يُحتسب الرصيد لكل شهر مكتمل من بداية السنة أو تاريخ التعيين، أيهما أحدث.','Leave accrues for each completed month from the start of the year or the hire date, whichever is later.')+'</div>'+fold('m14LeavePolicy','إعداد رصيد هذا الموظف','<div class="m14-grid">'+input('الاستحقاق السنوي بالأيام','m14Annual',S.annual,'number','min="0" step="0.01"')+select('دورة الرصيد','m14Cycle',[['service','تراكمي من تاريخ التعيين'],['anniversary','دورة سنوية بذكرى التعيين']],S.cycle)+input('رصيد افتتاحي / تسوية بالأيام','m14Opening',S.opening,'number','step="0.01"')+'</div><small><span data-mosh-language-label="You proposed a company default of 14 days, which can be changed. Hourly leave only reduces annual leave when configured to do so."><span data-mosh-arabic-source>14 يومًا هو إعداد الشركة المقترح منك، ويمكن تغييره. الإذن الساعي لا يخصم من السنوي إلا عند تحديد ذلك.</span></span></small>'+btn('تحديث الحساب','leave-policy'),'اختياري')+'<div id="m14LeaveForm"></div>'+fold('m14LeaveRecords','سجل الإجازات والأذونات',table(['النوع','الفترة','المدة','الحالة','إجراءات'],S.leave.slice().reverse().map(r=>'<tr><td>'+caption14(r.type)+'</td><td><bdi>'+E(stamp(r.startDate))+'</bdi><small><bdi>'+E(stamp(r.endDate))+'</bdi>'+(r.fromTime?' · '+E(r.fromTime+' → '+r.toTime):'')+'</small></td><td>'+(r.type==='ساعية'?measure14(r.hours,'ساعة'):measure14(leaveDays(r),'يوم'))+'</td><td>'+tag(r.status)+'</td><td><div class="m14-actions">'+btn('تعديل','leave-edit',r.id)+btn('حذف','leave-remove',r.id,'m14-danger')+'</div></td></tr>').join('')),S.leave.length+' سجل',false)+'</div>';}
function leaveForm(id=''){if(!S)return;S.leaveEdit=id;const r=S.leave.find(x=>String(x.id)===String(id))||{},type=r.type||'سنوية';const minDate=hrLeaveToday(),limit=id?'':'min="'+E(minDate)+'" data-hr-leave-date';const h=Q('m14LeaveForm');h.innerHTML='<details class="m14-fold" open><summary>'+caption14(id?'تعديل الإجازة':'إضافة إجازة أو إذن بالساعات')+'</summary><div><div class="m14-grid">'+select('نوع الإجازة','m14LType',['سنوية','ساعية','مرضية','بدون راتب','طارئة','أخرى',...(window.MoshApi?.user?.manageLeavePolicy&&String(window.MoshApi.user.employeeId)!==S.id?['مدفوعة']:type==='مدفوعة'?[type]:[])],type)+input('من تاريخ','m14LStart',r.startDate||minDate,'date',limit)+input('إلى تاريخ','m14LEnd',r.endDate||minDate,'date',limit)+input('من الساعة (للإذن الساعي)','m14LFrom',r.fromTime||'','time')+input('إلى الساعة (للإذن الساعي)','m14LTo',r.toTime||'','time')+select('الاعتماد','m14LStatus',[['approved','تسجيل إجازة معتمدة من الموارد البشرية'],['pending','إرسال إلى مسار الموافقات']],r.status||'approved')+textArea('السبب / الملاحظة','m14LNote',r.note||r.reason||'')+'</div><label><input type="checkbox" id="m14LDeduct" '+(r.deductAnnual?'checked':'')+'> <span data-mosh-language-label="Deduct Hourly Leave From Annual Leave (Based on Daily Work Hours)"><span data-mosh-arabic-source>خصم الإذن الساعي من الرصيد السنوي (حسب ساعات يوم العمل)</span></span></label><p><span data-mosh-language-label="The day count includes both the start and end dates. Leave exceeding the available balance is submitted for approval."><span data-mosh-arabic-source>الأيام تُحسب شاملة تاريخ البداية والنهاية. الإجازة التي تتجاوز الرصيد تُرسل للموافقة ولا تعتمد تلقائيًا.</span></span></p><div class="m14-actions">'+btn('إضافة إلى ملف الموظف','leave-stage','','primary')+btn('إلغاء','record-cancel','leave')+'</div></div></details>';dates(h);h.scrollIntoView({block:'nearest'});}
function linked(r){return !!r&&(!!r.approvalId||A(state.hrProRequests).some(q=>String(q.id)===String(r.id)));}
function stageLeave(){if(!permitted()||!dateValid(Q('m14LeaveForm')))return;const p=draft(),type=value('m14LType'),start=value('m14LStart'),end=type==='ساعية'?start:value('m14LEnd'),old=S.leave.find(r=>r.id===S.leaveEdit);if(!p.name||!iso(p.hireDate)){toast('أدخل اسم الموظف وتاريخ بدء العمل أولاً.',true);return;}if(!iso(start)||!iso(end)||end<start||start<p.hireDate){toast('تحقق من التواريخ. الإجازة لا تسبق تاريخ التعيين.',true);return;}
 const from=type==='ساعية'?value('m14LFrom'):'',to=type==='ساعية'?value('m14LTo'):'';
 const changed=!old||old.type!==type||old.startDate!==start||old.endDate!==end||(old.fromTime||'')!==from||(old.toTime||'')!==to;
 if(changed){const violation=hrLeaveDateViolation(start,from);if(violation){toast(violation,true);return;}}
 const overlap=S.leave.some(r=>r.id!==S.leaveEdit&&['pending','approved'].includes(r.status)&&iso(r.startDate)&&iso(r.endDate)&&start<=r.endDate&&end>=r.startDate&&(type!=='ساعية'||r.type!=='ساعية'||!(value('m14LTo')<=r.fromTime||value('m14LFrom')>=r.toTime)));if(overlap){toast('الفترة تتداخل مع إجازة محفوظة أو قيد الموافقة. عدّل السجل الموجود بدل تكراره.',true);return;}let hours=0;if(type==='ساعية'){const a=value('m14LFrom'),b=value('m14LTo');if(!a||!b||b<=a){toast('حدد بداية الإذن ونهايته بشكل صحيح.',true);return;}hours=hrCalculateAttendanceHours(a,b,0);}
 const without=Object.assign({},p,{leaveRecords:S.leave.filter(r=>r.id!==S.leaveEdit)}),available=balance(without).available,workday=Math.max(1,num(p.workdayHours??state.hrProSettings?.workdayHours,8)),deduct=type==='ساعية'&&Q('m14LDeduct').checked,days=type==='ساعية'?hours/workday:difference(start,end)+1;const exceeds=(type==='سنوية'||deduct)&&days>available+1e-7,status=exceeds?'pending':value('m14LStatus');
 const rec=Object.assign({},old||{id:uid('LEAVE'),createdAt:now(),createdBy:name()},{type,startDate:start,endDate:end,days:type==='ساعية'?0:days,hours,fromTime:type==='ساعية'?value('m14LFrom'):'',toTime:type==='ساعية'?value('m14LTo'):'',workdayHours:workday,deductAnnual:deduct,status,note:value('m14LNote'),overrideRequested:exceeds,updatedAt:now(),updatedBy:name()});
 if(old)S.leave[S.leave.indexOf(old)]=rec;else S.leave.push(rec);mark('leave');pane('leave',leaveHtml(S.base));toast(exceeds?'المدة أكبر من المتاح؛ سيُنشأ طلب موافقة عند حفظ ملف الموظف.':'أضيفت الإجازة للقائمة. اضغط «حفظ وإغلاق» لاعتمادها.');}
function attHours(r){if(r.hours!==''&&r.hours!=null&&Number.isFinite(Number(r.hours)))return Number(r.hours);return hrCalculateAttendanceHours(r.inTime||r.start,r.outTime||r.end,r.breakMinutes||0);}
function attendanceHtml(p){session(p);const x=Q('staffName')?draft():p||{},month=today().slice(0,7),rs=S.attendance.filter(r=>String(r.date).startsWith(month)&&r.status!=='cancelled'),days=new Set(rs.map(r=>r.date)).size,hrs=rs.reduce((s,r)=>s+attHours(r),0),delay=rs.reduce((s,r)=>s+num(r.delayMinutes),0);return '<div class="m14"><div class="m14-head"><div><strong><span data-mosh-language-label="Attendance Record"><span data-mosh-arabic-source>سجل دوام</span></span> '+E(x.name||'الموظف الجديد')+'</strong><p><span data-mosh-language-label="Check-in and check-out records that can be linked to an attendance device later."><span data-mosh-arabic-source>سجلات حضور وانصراف قابلة للربط لاحقًا بجهاز الدوام.</span></span></p></div>'+btn('+ تسجيل دوام','att-form','','primary')+'</div><div class="m14-kpis">'+kpi('أيام مسجّلة هذا الشهر',days)+kpi('ساعات مسجّلة',round(hrs))+kpi('دقائق التأخير المسجّلة',delay)+kpi('سجلات غير مكتملة',rs.filter(r=>!(r.outTime||r.end)).length)+'</div><div class="m14-note info"><span data-mosh-language-label="Start Work does not record a time clock entry or mark an absence. Each attendance record identifies its source. Days without records are not automatically counted as absences."><span data-mosh-arabic-source>لا نسجّل غيابًا افتراضيًا ولا بصمة من زر «بدء العمل». المصدر موضح بجانب كل سجل، والأيام غير المسجّلة لا تُعدّ غيابًا تلقائيًا.</span></span></div><div id="m14AttForm"></div>'+fold('m14AttendanceRecords','سجل الحضور والانصراف',table(['التاريخ','الحضور','الانصراف','الساعات','المصدر','إجراءات'],S.attendance.slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))).map(r=>'<tr><td><bdi>'+E(stamp(r.date))+'</bdi></td><td><bdi>'+E(r.inTime||r.start||'—')+'</bdi></td><td><bdi>'+E(r.outTime||r.end||'—')+'</bdi></td><td>'+round(attHours(r))+'</td><td>'+caption14(r.source==='device'?'جهاز الدوام':r.type==='correction'?'تصحيح معتمد':'إدخال الموارد البشرية')+'</td><td><div class="m14-actions">'+btn('تعديل','att-edit',r.id)+btn('حذف','att-remove',r.id,'m14-danger')+'</div></td></tr>').join('')),S.attendance.length+' سجل',false)+'</div>';}
function attendanceForm(id=''){S.attEdit=id;const r=S.attendance.find(x=>x.id===id)||{},h=Q('m14AttForm');h.innerHTML='<details class="m14-fold" open><summary>'+caption14(id?'تعديل سجل الدوام':'تسجيل حضور وانصراف')+'</summary><div><div class="m14-grid">'+input('التاريخ','m14ADate',r.date||today(),'date')+input('وقت الحضور','m14AIn',r.inTime||r.start||'','time')+input('وقت الانصراف (اختياري)','m14AOut',r.outTime||r.end||'','time')+input('الاستراحة بالدقائق','m14ABreak',r.breakMinutes||0,'number','min="0"')+input('تأخير موثق بالدقائق','m14ADelay',r.delayMinutes||0,'number','min="0"')+input('ملاحظة','m14ANote',r.note||'')+'</div><div class="m14-actions">'+btn('إضافة إلى ملف الموظف','att-stage','','primary')+btn('إلغاء','record-cancel','attendance')+'</div></div></details>';dates(h);}
function stageAttendance(){if(!permitted()||!dateValid(Q('m14AttForm')))return;const date=value('m14ADate'),a=value('m14AIn'),b=value('m14AOut'),br=num(value('m14ABreak')),delay=num(value('m14ADelay'));if(!iso(date)||!a||date>today()){toast('حدد تاريخًا صحيحًا غير مستقبلي ووقت الحضور.',true);return;}const old=S.attendance.find(r=>r.id===S.attEdit);if(!old&&S.attendance.some(r=>r.date===date&&r.status!=='cancelled')){toast('يوجد سجل لهذا اليوم. عدّل السجل الموجود بدل تكراره.',true);return;}if(br<0||delay<0||b&&br>hrCalculateAttendanceHours(a,b,0)*60){toast('تحقق من مدة الاستراحة والتأخير.',true);return;}const r=Object.assign({},old||{id:uid('ATT'),createdAt:now(),createdBy:name()},{date,inTime:a,start:a,outTime:b,end:b,breakMinutes:br,delayMinutes:delay,hours:b?round(hrCalculateAttendanceHours(a,b,br)):null,note:value('m14ANote'),source:'manual',status:'approved',updatedAt:now(),updatedBy:name()});if(old)S.attendance[S.attendance.indexOf(old)]=r;else S.attendance.push(r);mark('attendance');pane('attendance',attendanceHtml(S.base));toast('أضيف سجل الدوام. اضغط «حفظ وإغلاق» لاعتماده.');}
const isMine=(t,p)=>t&&p&&(t.assigneeId?String(t.assigneeId)===String(p.id):!!p.name&&normalizeStaffName(t.assignee)===normalizeStaffName(p.name));
function performance(p,period='month'){const tasks=A(state.salesTasks).filter(t=>isMine(t,p)),open=tasks.filter(t=>t.status==='in_progress'),from=period==='all'?0:Date.parse(today().slice(0,7)+'-01T00:00:00'),done=tasks.filter(t=>dwrDone(t)&&dwrEnd(t)>=from&&dwrEnd(t)<=Date.now()),timed=done.filter(t=>dwrWork(t)>0),total=timed.reduce((s,t)=>s+dwrWork(t),0),due=done.filter(t=>iso(t.dueDate)&&dwrEnd(t)>0),ontime=due.filter(t=>dwrEnd(t)<=Date.parse(t.dueDate+'T23:59:59')).length,revisions=done.reduce((s,t)=>s+dwrRev(t),0);return{tasks,open,done,total,timed:timed.length,avg:timed.length?total/timed.length:0,due:due.length,ontime,revisions};}
function perfHtml(p){const x=p||draft(),m=performance(x),rows=m.tasks.slice().sort((a,b)=>num(b.id)-num(a.id)).map(t=>'<tr><td>'+MoshTaskUI.identityHtml(t)+'</td><td>'+caption14(t.department||t.closedFromDepartment||'')+'</td><td>'+caption14(t.status==='in_progress'?workflowEmployeeLabel(t):dwrDone(t)?'منجزة':t.status)+'</td><td>'+(iso(t.dueDate)?E(stamp(t.dueDate)):caption14('غير محدد'))+'</td><td>'+E(dwrFmt(dwrWork(t)))+'</td><td>'+btn('فتح','task',String(t.id))+'</td></tr>').join('');return '<div class="m14"><div class="m14-head"><div><strong><span data-mosh-language-label="Tasks and Performance"><span data-mosh-arabic-source>مهام وأداء</span></span> '+E(x.name||'الموظف الجديد')+'</strong><p><span data-mosh-language-label="Current-month summary for tasks assigned to this employee."><span data-mosh-arabic-source>ملخص الشهر الحالي من المهام المسندة لهذا الموظف فقط.</span></span></p></div></div><div class="m14-kpis">'+kpi('مهام جارية',m.open.length)+kpi('منجزة هذا الشهر',m.done.length)+kpi('طلبات تعديل للمنجزة',m.revisions)+kpi('التزام بالموعد',m.due?Math.round(m.ontime/m.due*100)+'%':'—')+'</div><div class="m14-kpis">'+kpi('إجمالي وقت المهام',dwrFmt(m.total))+kpi('متوسط وقت المهمة',dwrFmt(m.avg))+kpi('بانتظار المراجعة',m.open.filter(t=>t.employeeState==='submitted').length)+kpi('متأخرة حاليًا',m.open.filter(t=>iso(t.dueDate)&&t.dueDate<today()).length)+'</div><p><span data-mosh-language-label="Time comes from the task timer rather than attendance hours. A dash indicates unavailable data. Incomplete data does not generate an automatic rating."><span data-mosh-arabic-source>الوقت من مؤقت المهام وليس من ساعات الحضور. «—» تعني أن البيانات غير متاحة، ولا نمنح تقييم أداء تلقائيًا من بيانات ناقصة.</span></span></p>'+fold('m14EmployeeTasks','قائمة مهام الموظف',table(['المهمة / العميل','القسم','الحالة','الموعد','الوقت المسجل',''],rows),m.tasks.length+' مهمة',false)+fold('m14EmployeeEvaluations','التقييمات المسجّلة',table(['التاريخ','النتيجة','ملاحظة','المقيّم',''],A(x.evaluationRecords).slice().reverse().map(r=>'<tr><td>'+E(stamp(r.date))+'</td><td>'+E(r.score??r.rating??'—')+'</td><td>'+E(r.note||r.notes||'')+'</td><td>'+E(r.by||'')+'</td><td>'+btn('تعديل','eval-edit',String(x.id)+'|'+String(r.id))+' '+btn('حذف','eval-remove',String(x.id)+'|'+String(r.id),'m14-danger')+'</td></tr>').join('')),A(x.evaluationRecords).length+' تقييم')+'</div>';}
const previousOverview14=window.hrOverviewPaneHtml;
window.hrOverviewPaneHtml=function(p){if(!p)return '<div class="m14-note info"><span data-mosh-language-label="Enter the employee&#39;s name and employment details. You can add documents, assigned assets, leave, and attendance records before saving and closing the profile."><span data-mosh-arabic-source>أدخل اسم الموظف وبياناته الوظيفية. يمكنك إضافة الوثائق والعهد والإجازات وسجلات الدوام قبل حفظ وإغلاق الملف.</span></span></div>';const m=performance(p),b=balance(p);return '<div class="m14"><div class="m14-kpis">'+kpi('القسم','','',caption14(p.department||'—'))+kpi('المدير المباشر',getStaffDirectManagerName(p)||'غير محدد')+kpi('الإجازة المتاحة','','',measure14(b.available,'يوم'))+kpi('المهام الجارية',m.open.length)+'</div><div class="m14-kpis">'+kpi('منجزة هذا الشهر',m.done.length)+kpi('الالتزام بالموعد',m.due?Math.round(m.ontime/m.due*100)+'%':'—')+kpi('العهد المسلّمة',employeeAssets(p).filter(a=>!returnedAsset(a)).length)+kpi('الوثائق',A(p.documents).length)+'</div><p><span data-mosh-language-label="Details are available in the relevant tab. Missing data does not count as poor performance or absence."><span data-mosh-arabic-source>التفاصيل في التبويب المختص. لا تُعدّ البيانات الناقصة أداءً ضعيفًا أو غيابًا.</span></span></p></div>';};
window.hrLeavePaneHtml=p=>{session(p);return leaveHtml(p);};window.hrAttendancePaneHtml=p=>{session(p);return attendanceHtml(p);};window.hrPerformancePaneHtml=p=>perfHtml(p||S?.base||{});
function showAccountStatus(pane,account,announcement=''){
 if(!account){
  pane.innerHTML='<div class="m14-empty" role="status"><span data-mosh-language-label="This employee has no linked login account."><span data-mosh-arabic-source>لا يوجد حساب دخول مرتبط بهذا الموظف.</span></span></div>';
  return;
 }
 const label=account.active?'فعّال':'متجمّد';
 const action=account.active?'تجميد الحساب':'إعادة تفعيل الحساب';
 pane.innerHTML='<div class="hr-profile-section">'+
  '<span class="hr-status '+(account.active?'active':'inactive')+'">'+caption14(label)+'</span>'+
  (account.canChange?'<p><span data-mosh-language-label="Suspending login preserves the employee&#39;s profile and history."><span data-mosh-arabic-source>التجميد يوقف الدخول إلى النظام مع حفظ ملف الموظف وسجلّه.</span></span></p>'+
   '<div class="m14-actions"><button type="button" class="btn '+(account.active?'hr-staff-delete':'primary')+'" data-hr-account-toggle>'+caption14(action)+'</button></div>':'')+
  (account.activationBlocked?'<p><span data-mosh-language-label="Activate the employee profile before reactivating the login account."><span data-mosh-arabic-source>فعّل الملف الوظيفي أولاً لإعادة تفعيل حساب الدخول.</span></span></p>':'')+
  (announcement?'<p role="status">'+caption14(announcement)+'</p>':'')+'</div>';
 const button=pane.querySelector('[data-hr-account-toggle]');
 if(button)button.onclick=()=>loadAccountStatus(pane,account,button);
}
async function loadAccountStatus(pane,change=null,button=null){
 const actor=MoshApi.user?.id;
 if(!actor||pane.getAttribute('aria-busy')==='true')return;
 const current=()=>pane.isConnected&&MoshApi.user?.id===actor;
 pane.setAttribute('aria-busy','true');
 if(button)button.disabled=true;
 try{
  if(change?.active&&!await ask('تجميد حساب الدخول لهذا الموظف؟'))return;
  if(!current())return;
  const path='/hr/account-status/'+encodeURIComponent(pane.dataset.accountEmployee);
  if(!change)pane.innerHTML='<p role="status"><span data-mosh-language-label="Loading account status…"><span data-mosh-arabic-source>جارٍ تحميل حالة الحساب…</span></span></p>';
  const account=await MoshApi.request(path,change?{
   method:'PUT',body:{accountId:change.accountId,_version:change._version,active:!change.active}
  }:{cache:'no-store'});
  if(current())showAccountStatus(pane,account,change?(account.active?'تم تفعيل الحساب.':'تم تجميد الحساب.'):'');
 }catch(error){
  if(current()){
   pane.innerHTML='<p class="m14-error" role="alert">'+caption14(error.message||'تعذر جلب حالة الحساب.')+'</p>'+
    '<button type="button" class="btn" data-hr-account-retry><span data-mosh-language-label="Refresh Account Status"><span data-mosh-arabic-source>تحديث حالة الحساب</span></span></button>';
   pane.querySelector('[data-hr-account-retry]').onclick=()=>loadAccountStatus(pane);
  }
 }finally{
  pane.removeAttribute('aria-busy');
  if(button?.isConnected)button.disabled=false;
 }
}
const compensationAmounts=[
 ['monthlySalary','الراتب الشهري'],
 ['foodAllowance','بدل الطعام'],
 ['transportAllowance','بدل المواصلات'],
 ['phoneAllowance','بدل الهاتف']
];
const compensationViews=new WeakMap();
function canReadCompensation(){
 const account=window.MoshApi?.user, permissions=window.MoshAuth37;
 if(!account?.id||account.active===false)return false;
 return account.isRoot===true||account.roleId==='app_programmer'||
  (permissions?.departmentApp(account.department)==='hr'&&permissions.canModule('hr','view')&&permissions.canModule('hr','details'));
}
function compensationPane(employeeId,inEditor=false){
 return '<div class="m14'+(inEditor?' hr-profile-pane':'')+'"'+(inEditor?' data-pane="compensation"':'')+
  ' data-hr-compensation-pane data-compensation-employee="'+E(employeeId||'')+'"></div>';
}
function compensationCurrent(pane,view){
 return pane.isConnected&&compensationViews.get(pane)===view&&window.MoshApi?.user?.id===view.actor&&canReadCompensation();
}
function compensationPath(pane){
 return '/r19/hr/compensation?employeeId='+encodeURIComponent(pane.dataset.compensationEmployee);
}
function compensationMessage(element,text,error=false,english){
 if(window.MoshLanguage)window.MoshLanguage.setText(element,text,english);
 else element.textContent=text;
 element.hidden=!text;
 element.classList.toggle('error',error);
 element.setAttribute('role',error?'alert':'status');
}
async function downloadCompensation(pane,view,file,button,message){
 if(!compensationCurrent(pane,view))return;
 button.disabled=true;
 try{
  const blob=await MoshApi.request('/files/'+encodeURIComponent(file.key)+'/content',{binary:true,cache:'no-store'});
  if(!compensationCurrent(pane,view))return;
  const href=URL.createObjectURL(blob), anchor=document.createElement('a');
  anchor.href=href;
  anchor.download=file.name||'مرفق التعويضات';
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(()=>URL.revokeObjectURL(href),30000);
 }catch(error){
  if(compensationCurrent(pane,view))compensationMessage(message,error.message||'تعذّر تنزيل المرفق.',true);
 }finally{
  button.disabled=false;
 }
}
async function uploadCompensation(draft){
 const {key,file}=draft;
 if(draft.uploaded)return key;
 try{
  await MoshApi.upload({key,kind:'hr-compensation',blob:file,name:file.name});
 }catch(error){
  if(error.status!==409)throw error;
  const existing=await MoshApi.request('/files/'+encodeURIComponent(key),{cache:'no-store'});
  if(existing?.kind!=='hr-compensation'||existing.name!==file.name||Number(existing.size)!==file.size)throw error;
 }
 draft.uploaded=true;
 return key;
}
function compensationAmount(raw){
 return raw.trim().replace(/[٠-٩]/g,n=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(n)))
  .replace(/[۰-۹]/g,n=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(n))).replace('٫','.').replace(/^\./,'0.');
}
function renderCompensation(pane,view,data,announcement=''){
 const editable=data.canEdit===true, readonly=editable?'':' disabled';
 const file=data.attachment?.key?data.attachment:null;
 const amounts=compensationAmounts.map(([field,label])=>'<label>'+caption14(label)+'<input name="'+field+'" type="text" inputmode="decimal" autocomplete="off" maxlength="15" value="'+E(data[field]??'')+'"'+readonly+'></label>');
 pane.innerHTML='<form class="hr-profile-section" data-hr-compensation-form autocomplete="off">'+
  '<h3><span data-mosh-language-label="Compensation and Allowances"><span data-mosh-arabic-source>التعويضات والبدلات</span></span></h3><div class="m14-grid">'+amounts[0]+
  '<label><span data-mosh-language-label="Raise Date"><span data-mosh-arabic-source>تاريخ الزيادة</span></span><input type="date" name="raiseDate" value="'+E(data.raiseDate||'')+'"'+readonly+'></label>'+amounts.slice(1).join('')+
  (editable?'<label><span data-mosh-language-label="Attach a File (Optional)"><span data-mosh-arabic-source>إرفاق ملف (اختياري)</span></span><input type="file" name="attachment"></label>':'')+'</div>'+
  (file?'<div class="m14-actions"><span><span data-mosh-language-label="Saved Attachment"><span data-mosh-arabic-source>المرفق المحفوظ</span></span> <b>'+(file.name?E(file.name):caption14('مرفق التعويضات'))+'</b></span>'+
   '<button type="button" class="btn" data-hr-compensation-preview>معاينة</button><button type="button" class="btn" data-hr-compensation-download><span data-mosh-language-label="Download File"><span data-mosh-arabic-source>تنزيل الملف</span></span></button></div>':'')+
  '<div class="m14-note" role="status" data-hr-compensation-message hidden></div>'+
  (editable?'<div class="m14-actions"><button type="submit" class="btn primary" data-hr-compensation-save><span data-mosh-language-label="Save Compensation"><span data-mosh-arabic-source>حفظ التعويضات</span></span></button>'+
   '<button type="button" class="btn" data-hr-compensation-reload hidden><span data-mosh-language-label="Load Current Values"><span data-mosh-arabic-source>تحميل القيم الحالية</span></span></button></div>':'')+'</form>';
 const form=pane.querySelector('[data-hr-compensation-form]');
 const message=form.querySelector('[data-hr-compensation-message]');
 compensationMessage(message,announcement);
 dates(form);
 const download=form.querySelector('[data-hr-compensation-download]');
 const preview=form.querySelector('[data-hr-compensation-preview]');
 if(preview)preview.onclick=()=>{if(compensationCurrent(pane,view))MoshPreview.open(file.key);};
 if(download)download.onclick=()=>downloadCompensation(pane,view,file,download,message);
 if(!editable)return;
 const submit=form.querySelector('[data-hr-compensation-save]');
 const reload=form.querySelector('[data-hr-compensation-reload]');
 reload.onclick=()=>loadCompensation(pane,true);
 let busy=false, body=null, draft=null;
 form.addEventListener('submit',async event=>{
  event.preventDefault();
  if(busy||!compensationCurrent(pane,view))return;
  const values={};
  if(!body){
   if(!dateValid(form))return;
   for(const [field,label] of compensationAmounts){
    const input=form.elements.namedItem(field), value=compensationAmount(input.value);
    if(value&&!/^[0-9]{1,12}(?:\.[0-9]{1,2})?$/.test(value)){
     compensationMessage(message,'أدخل قيمة صحيحة في حقل «'+label+'» بدقّة تصل إلى منزلتين عشريتين.',true,'Enter a valid amount for '+translated14(label)+' with up to two decimal places.');
     input.focus();
     return;
    }
    values[field]=value||null;
   }
   values.raiseDate=form.elements.namedItem('raiseDate').value||null;
   const selected=form.elements.namedItem('attachment').files[0];
   if(selected&&draft?.file!==selected)draft={key:uid('HR-COMP-FILE').replace('/','-'),file:selected,uploaded:false};
   if(!selected)draft=null;
  }
  busy=true;
  form.setAttribute('aria-busy','true');
  form.querySelectorAll('input,.m14-date-picker').forEach(field=>{field.disabled=true;});
  submit.disabled=true;
  reload.hidden=true;
  compensationMessage(message,draft&&!draft.uploaded?'جارٍ رفع المرفق…':'جارٍ حفظ التعويضات…');
  try{
   if(!body){
    values.attachmentKey=draft?await uploadCompensation(draft):file?.key||null;
    if(!compensationCurrent(pane,view))return;
    body={...values,_version:data._version,requestId:uid('HR-COMP-REQ').replace('/','-')};
   }
   compensationMessage(message,'جارٍ حفظ التعويضات…');
   const saved=await MoshApi.request(compensationPath(pane),{method:'PUT',body});
   if(!compensationCurrent(pane,view))return;
   if(saved?.employeeId!==pane.dataset.compensationEmployee)throw new Error('تعذّر تأكيد الحفظ.');
   renderCompensation(pane,view,saved,'تم حفظ التعويضات والبدلات.');
   pane.querySelector('[data-hr-compensation-save]')?.focus();
  }catch(error){
   if(!compensationCurrent(pane,view))return;
   const uncertain=!!body&&(error.network||!Number.isFinite(error.status)||error.status>=500);
   const conflict=!!body&&error.status===409;
   if(!uncertain)body=null;
   const text=uncertain?'تعذّر تأكيد الحفظ. أعد المحاولة للتحقق من العملية نفسها.':
    conflict?'عُدّلت التعويضات من جلسة أخرى. حمّل القيم الحالية قبل تعديلها.':error.message||'تعذّر حفظ التعويضات.';
   compensationMessage(message,text,true);
   reload.hidden=!conflict;
   (window.MoshLanguage?window.MoshLanguage.writeUiText(submit,((uncertain)?(window.MoshLanguage.uiCaption('التحقق وإعادة المحاولة',"Check and Try Again")):(window.MoshLanguage.uiCaption('حفظ التعويضات',"Save Compensation"))),"textContent"):(submit.textContent=uncertain?'التحقق وإعادة المحاولة':'حفظ التعويضات'));
  }finally{
   busy=false;
   form.removeAttribute('aria-busy');
   form.querySelectorAll('input,.m14-date-picker').forEach(field=>{field.disabled=!!body;});
   submit.disabled=!reload.hidden;
  }
 });
}
async function loadCompensation(pane,reload=false){
 if(!pane?.isConnected||!canReadCompensation())return;
 const actor=MoshApi.user.id, existing=compensationViews.get(pane);
 if(!reload&&existing?.actor===actor)return;
 const view={actor};
 compensationViews.set(pane,view);
 if(!pane.dataset.compensationEmployee){
  pane.innerHTML='<div class="m14-note info" role="status"><span data-mosh-language-label="Save the employee profile first, then reopen it to add compensation and allowances."><span data-mosh-arabic-source>احفظ ملف الموظف أولاً، ثم افتحه لإضافة التعويضات والبدلات.</span></span></div>';
  return;
 }
 pane.setAttribute('aria-busy','true');
 pane.innerHTML='<p role="status"><span data-mosh-language-label="Loading compensation and allowances…"><span data-mosh-arabic-source>جارٍ تحميل التعويضات والبدلات…</span></span></p>';
 try{
  const data=await MoshApi.request(compensationPath(pane),{cache:'no-store'});
  if(!compensationCurrent(pane,view))return;
  if(data?.employeeId!==pane.dataset.compensationEmployee)throw new Error('لم تكتمل بيانات التعويضات.');
  renderCompensation(pane,view,data);
 }catch(error){
  if(!compensationCurrent(pane,view))return;
  pane.innerHTML='<p class="m14-note error" role="alert">'+caption14(error.status===403?'عرض التعويضات يحتاج صلاحية الموارد البشرية.':error.message||'تعذّر تحميل التعويضات والبدلات.')+'</p>'+
   (error.status===403?'':'<button type="button" class="btn" data-hr-compensation-reload><span data-mosh-language-label="Try again"><span data-mosh-arabic-source>إعادة المحاولة</span></span></button>');
  const retry=pane.querySelector('[data-hr-compensation-reload]');
  if(retry)retry.onclick=()=>loadCompensation(pane,true);
 }finally{
  if(compensationCurrent(pane,view))pane.removeAttribute('aria-busy');
 }
}
function clearCompensation(pane){
 compensationViews.delete(pane);
 pane.replaceChildren();
 pane.removeAttribute('aria-busy');
}
for(const type of ['mosh:logout-complete','mosh:session-expired']){
 document.addEventListener(type,()=>hr.querySelectorAll('[data-hr-compensation-pane]').forEach(clearCompensation));
}
document.addEventListener('mosh:permissions-applied',()=>{
 const actor=window.MoshApi?.user?.id;
 if(!canReadCompensation())hr.querySelectorAll('[data-hr-compensation-tab]').forEach(button=>button.hidden=true);
 hr.querySelectorAll('[data-hr-compensation-pane]').forEach(pane=>{
  const view=compensationViews.get(pane);
  if(view&&(!canReadCompensation()||view.actor!==actor))clearCompensation(pane);
 });
});
window.MoshHRCompensation={canRead:canReadCompensation,pane:compensationPane,load:loadCompensation};

const previousEmployeeTab=window.switchHrEmployeeTab;
window.switchHrEmployeeTab=function(tab){
 const result=previousEmployeeTab.apply(this,arguments);
 if(tab==='account-status'){
  const pane=hr.querySelector('#staffWorkflowConfig [data-pane="account-status"].active');
  if(pane)void loadAccountStatus(pane);
 }
 if(tab==='compensation')void loadCompensation(hr.querySelector('#staffWorkflowConfig [data-pane="compensation"].active'));
 return result;
};
window.hrEmployeeFormHtml=function(p,identity,status){
 session(p);
 const box=document.createElement('div');
 box.innerHTML=oldForm.apply(this,arguments);
 const assets=box.querySelector('#staffIssuedAssets');
 if(assets){
  assets.type='hidden';
  assets.parentElement.hidden=true;
 }
 const documents=box.querySelector('.hr-profile-pane[data-pane="documents"]');
 if(documents){
  const root=document.createElement('div');
  root.id='m14EmployeeDocuments';
  root.className='m14';
  root.innerHTML='<div class="m14-actions" role="group" aria-label="الوثائق والذمم" style="margin-bottom:12px" data-mosh-language-attributes="{&quot;aria-label&quot;:[&quot;الوثائق والذمم&quot;,&quot;Documents and Assigned Assets&quot;]}">'+
   btn('الوثائق','documents-section','documents')+btn('الذمم','documents-section','custody')+'</div>';
  const documentList=document.createElement('div');
  documentList.dataset.hrFileSection='documents';
  documentList.append(...documents.childNodes);
  const custody=document.createElement('div');
  custody.id='m14Assets';
  custody.dataset.hrFileSection='custody';
  custody.innerHTML=assetHtml(p);
  root.append(documentList,custody);
  documents.append(root);
  documentSection(S.documentSection,root);
  const tab=box.querySelector('.hr-profile-tab[data-tab="documents"]');
  if(tab)window.MoshLanguage ? window.MoshLanguage.setText(tab,'الوثائق والذمم') : (tab.textContent='الوثائق والذمم');
 }
 const tabs=box.querySelector('.hr-profile-tabs');
 if(tabs&&canReadCompensation()){
  tabs.querySelector('[data-tab="employment"]').insertAdjacentHTML('afterend',
   '<button type="button" class="hr-profile-tab" data-tab="compensation" data-hr-compensation-tab onclick="switchHrEmployeeTab(\'compensation\')"><span data-mosh-language-label="Compensation and Allowances"><span data-mosh-arabic-source>التعويضات والبدلات</span></span></button>');
  box.querySelector('.hr-profile-shell').insertAdjacentHTML('beforeend',compensationPane(p?.id,true));
 }
 if(tabs&&!tabs.querySelector('[data-m14=contracts]'))tabs.insertAdjacentHTML('beforeend',btn('عقود الموظف','contracts',p?.id||''));
 const access=window.MoshAuth37;
 if(tabs&&p?.id&&access?.canModule('hr','view')&&access.canModule('hr','details')){
  tabs.insertAdjacentHTML('beforeend','<button type="button" class="hr-profile-tab" data-tab="account-status" onclick="switchHrEmployeeTab(\'account-status\')"><span data-mosh-language-label="Account Status"><span data-mosh-arabic-source>حالة الحساب</span></span></button>');
  box.querySelector('.hr-profile-shell').insertAdjacentHTML('beforeend','<div class="hr-profile-pane m14" data-pane="account-status" data-account-employee="'+E(p.id)+'"></div>');
 }
 const type=box.querySelector('#staffContractType');
 if(type&&p?.contractType==='مشروع')type.insertAdjacentHTML('beforeend','<option value="مشروع" selected data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Project (Previously Saved Value)&quot;]}">مشروع (قيمة سابقة محفوظة)</option>');
 return box.innerHTML;
};
const project=typeof HR_CONTRACT_TYPES!=='undefined'?HR_CONTRACT_TYPES.indexOf('مشروع'):-1;if(project>=0)HR_CONTRACT_TYPES.splice(project,1,'تجربة');
window.saveStaffProfile=async function(id=''){
 if(!dateValid(hr))return false;
 collectAssets();
 const snap=S;
 if(snap?.dirtyKinds.has('assets')&&snap.assets.some(a=>!String(a.name||'').trim())){
  toast('أدخل اسم الجهاز أو وصف العهدة.',true);
  switchHrEmployeeTab('documents');
  documentSection('custody');
  return false;
 }
 if(!snap||!Q('m14Assets'))return oldSave.apply(this,arguments);
 const who=value('staffName'),originalSave=window.save,account=window.MoshApi?.user?.id;
 window.save=function(){
  const p=id?getStaffProfileById(id):getStaffProfileByName(who);
  if(p){
   if(snap.dirtyKinds.has('assets')){
    p.assets=clone([...snap.assets,...A(p.assets).filter(linkedAsset)]);
    p.issuedAssets=p.assets.filter(a=>!returnedAsset(a)).map(a=>a.name).join(' + ');
   }
   if(snap.dirtyKinds.has('leave')){
    p.leaveRecords=clone(snap.leave);
    p.annualLeaveDays=num(snap.annual,14);
    p.leaveOpeningBalance=num(snap.opening);
    for(const r of p.leaveRecords){
     if(r.status==='pending'&&!r.approvalId&&!A(state.hrProRequests).some(q=>String(q.id)===String(r.id))){
      const a=hrCreateApproval('leave_override',p,r.id,'طلب إجازة '+r.type+' — '+(r.type==='ساعية'?r.hours+' ساعة':leaveDays(r)+' يوم'),{days:leaveDays(r),type:r.type,startDate:r.startDate,endDate:r.endDate,hours:r.hours});
      r.approvalId=a.id;
     }
    }
   }
   if(snap.dirtyKinds.has('attendance'))p.attendanceRecords=clone(snap.attendance);
   if(snap.changed){
    p.auditTrail=A(p.auditTrail);
    p.auditTrail.push({time:now(),by:name(),text:'تحديث العهد والإجازات وسجلات الدوام من ملف الموظف.'});
   }
  }
  return originalSave.apply(this,arguments);
 };
 try{
  const result=await oldSave.call(this,id);
  if(result!==false){
   if(S===snap)S=null;
   Q('m14Pending')?.remove();
   if(result===true&&account&&account===window.MoshApi?.user?.id&&!hrStaffFormOpen)setDirtyState(false);
  }
  return result;
 }finally{window.save=originalSave;}
};
const oldOpen=window.openStaffEmployeeForm;window.openStaffEmployeeForm=function(){if(!Q('staffDocuments13A')||!S?.changed)S=null;return oldOpen.apply(this,arguments);};
const oldClose=window.closeStaffEmployeeForm;window.closeStaffEmployeeForm=function(){const result=oldClose.apply(this,arguments);if(result!==false&&!hrStaffFormOpen)S=null;return result;};
const managerDepartmentsDialog = 'hrManagerDepartments';
async function saveDepartmentManager(owner,body,suffix=''){
 const current=()=>owner&&MoshApi.user?.id===owner;
 await MoshApi.flush();
 if(!current())throw new Error('تغيّر حساب الدخول؛ افتح قائمة مدراء الأقسام من جديد.');
 const options={method:'PUT',body:{...body,requestId:crypto.randomUUID()}};
 let result;
 try{result=await MoshApi.request('/hr/department-managers'+suffix,options);}
 catch(error){
  if(!error.network||!current())throw error;
  result=await MoshApi.request('/hr/department-managers'+suffix,options);
 }
 if(!current())throw new Error('تغيّر حساب الدخول.');
 if(suffix)MoshApi.departmentManagerCoverage=result;else{
  MoshApi.departmentManagerCoverage=result.coverage||null;
  MoshApi.acceptServerChanges(result.changes,owner);
 }
}
function refreshManagerAssignments(){
 MoshHR13.go('employees','managers');
 decorate();
 const list=Q('m14Managers');
 if(list)list.open=true;
}
function chooseManagerDepartments(person,startingDepartment){
 const owner=MoshApi.user?.id,id=String(person.id);
 const departments=managerAssignmentDepartments();
 const expected=Object.fromEntries(departments.map(department=>[department,String(state.departmentManagers?.[department]||'')]));
 const rows=departments.map(department=>{
  const current=getStaffProfileById(expected[department]);
  const alreadyAssigned=expected[department]===id;
  const checked=alreadyAssigned||department===startingDepartment?'checked':'';
  return '<label class="sd32-choice"><input type="checkbox" name="department" value="'+E(department)+'" '+checked+
   (alreadyAssigned?' disabled':'')+'><span><b>'+caption14(departmentDisplayName(department))+'</b><small>'+
   (alreadyAssigned?caption14('يديره حالياً'):current?caption14('المدير الحالي:')+' '+E(current.name):caption14('بدون مدير'))+'</small></span></label>';
 }).join('');
 const d=MoshUI19.dialog(managerDepartmentsDialog,(window.MoshLanguage?window.MoshLanguage.uiTemplate(["تعيين الأقسام · ",""],"Assign Departments · [MOSH0]",[(person.name)]):('تعيين الأقسام · '+person.name)),
  '<form><p><span data-mosh-language-label="Select the departments for this manager. Selecting a department that already has a manager replaces the current manager."><span data-mosh-arabic-source>اختَر الأقسام لهذا المدير. عند اختيار قسم له مدير حالي، يحل المدير الجديد مكانه.</span></span></p>'+
  '<div class="sd32-choices">'+rows+'</div><p class="m14-error" role="alert" hidden></p><footer class="r19-dialog-actions">'+
  '<button type="submit" class="primary"><span data-mosh-language-label="Save Assignment"><span data-mosh-arabic-source>حفظ التعيين</span></span></button><button type="button" data-r19-close="'+managerDepartmentsDialog+'"><span data-mosh-language-label="Cancel"><span data-mosh-arabic-source>إلغاء</span></span></button></footer></form>');
 const form=d.querySelector('form'),saveButton=form.querySelector('button[type="submit"]');
 const choices=[...form.querySelectorAll('input[name="department"]:not(:disabled)')];
 const message=form.querySelector('[role="alert"]');
 const selected=()=>choices.filter(box=>box.checked).map(box=>box.value);
 const updateButton=()=>{saveButton.disabled=d.getAttribute('aria-busy')==='true'||!selected().length;};
 form.addEventListener('change',updateButton);
 updateButton();
 form.onsubmit=async event=>{
  event.preventDefault();
  const changes=selected().map(department=>({department,expectedManagerId:expected[department]}));
  if(!changes.length||d.getAttribute('aria-busy')==='true')return;
  d.setAttribute('aria-busy','true');
  message.hidden=true;
  choices.forEach(box=>box.disabled=true);
  updateButton();
  try{
   await saveDepartmentManager(owner,{managerId:id,departments:changes});
   MoshUI19.close(managerDepartmentsDialog,true);
   toast('تم تعيين المدير للأقسام المختارة.');
   refreshManagerAssignments();
  }catch(error){
   (window.MoshLanguage?window.MoshLanguage.writeUiText(message,((error.message)||(window.MoshLanguage.uiCaption('تعذر حفظ التعيين.',"Could not save the assignment."))),"textContent"):(message.textContent=error.message||'تعذر حفظ التعيين.'));
   message.hidden=false;
  }finally{
   d.removeAttribute('aria-busy');
   choices.forEach(box=>box.disabled=false);
   updateButton();
  }
 };
}
window.assignDepartmentManagerBackupFromHR=async function(dept){
 if(!window.MoshAuth37?.canModule?.('hr','edit')){
  toast('لا تملك صلاحية تعيين مدير بديل.',true);
  return false;
 }
 const field=Array.from(hr.querySelectorAll('select[data-hr-backup-department]'))
  .find(input=>input.dataset.hrBackupDepartment===dept&&input.getClientRects().length);
 if(!field||field.disabled)return false;
 const id=String(field.value||''),expected=String(MoshApi.departmentManagerCoverage?.backups?.[dept]||'');
 if(id===expected)return true;
 field.disabled=true;
 try{
  await saveDepartmentManager(MoshApi.user?.id,{department:dept,managerId:id,expectedManagerId:expected},'/backup');
  toast(id?'تم حفظ المدير البديل.':'تم إلغاء المدير البديل.');
  refreshManagerAssignments();
  return true;
 }catch(error){
  toast(error.message||'تعذر حفظ المدير البديل.',true);
  return false;
 }finally{field.disabled=false;}
};

window.assignDepartmentManagerFromHR=async function(dept){
 if(!window.MoshAuth37?.canModule?.('hr','edit')){
  toast('لا تملك صلاحية تعيين مدراء الأقسام.',true);
  return false;
 }
 const field=Array.from(hr.querySelectorAll('select[data-hr-manager-department]')).find(e=>e.dataset.hrManagerDepartment===dept&&e.getClientRects().length)||Q('hrDeptManager_'+dept);
 if(!field){toast('تعذر العثور على اختيار المدير.',true);return false;}
 const id=String(field.value||''),expected=String(state.departmentManagers?.[dept]||'');
 if(id){
  const person=getStaffProfileById(id);
  if(!person||!isStaffAssignable(person)){toast('اختر موظفاً نشطاً.',true);return false;}
  chooseManagerDepartments(person,dept);
  return true;
 }
 if(!expected){toast('القسم بدون مدير حالياً.');return true;}
 const owner=MoshApi.user?.id;
 if(!await ask('إلغاء مدير قسم '+departmentDisplayName(dept)+'؟'))return false;
 field.disabled=true;
 try{
  await saveDepartmentManager(owner,{department:dept,managerId:'',expectedManagerId:expected});
  toast('تم إلغاء مدير القسم.');
  refreshManagerAssignments();return true;
 }catch(error){toast(error.message||'تعذر حفظ التعيين.',true);return false;}
 finally{field.disabled=false;}
};
hr.addEventListener('change',event=>{
 const field=event.target.closest?.('select[data-hr-manager-department]');
 if(field?.value)window.assignDepartmentManagerFromHR(field.dataset.hrManagerDepartment);
});
// Repeated settings and records are collapsed by default, with their labels/counts visible.
function wrap(el,id,title){if(!el||el.closest('details')||el.closest('.m14-modal'))return;const d=document.createElement('details');d.id=id;d.className='m14-fold m14';const s=document.createElement('summary');if(window.MoshLanguage)window.MoshLanguage.setText(s,title);else s.textContent=title;const body=document.createElement('div');el.before(d);d.append(s,body);body.append(el);}
function decorate(){hr.querySelectorAll('#h13EmployeeRows [data-h13="profile"]').forEach(b=>{const td=b.parentElement;if(td.querySelector('[data-m14="employee-edit"]'))return;const id=b.dataset.value||'';td.insertAdjacentHTML('beforeend',' '+btn('تعديل','employee-edit',id)+' '+btn('أرشفة','employee-remove',id,'m14-danger'));});const managers=hr.querySelector('#h13EmployeesBody .hr-manager-table-wrap');wrap(managers,'m14Managers','مدراء الأقسام — فتح / طيّ القائمة');const tabs=hr.querySelector('.h13-tabs');if(tabs?.querySelector('.active')?.dataset.value==='expiry'&&!Q('m14ExpiryContracts')){const area=Q('h13EmployeesBody');if(area){const records=area.querySelector('.h13-table-wrap');wrap(records,'m14ExpiryTable','تواريخ انتهاء العقود والوثائق — فتح / طيّ');area.insertAdjacentHTML('afterbegin','<div id="m14ExpiryContracts" class="m14"><div class="m14-head"><div><strong><span data-mosh-language-label="Employee Contracts"><span data-mosh-arabic-source>عقود الموظفين</span></span></strong><p><span data-mosh-language-label="Create a contract, write its terms, preview it, and record both signatures."><span data-mosh-arabic-source>إنشاء عقد وكتابة الشروط ومعاينته وتسجيل توقيع الطرفين.</span></span></p></div><div class="m14-actions">'+btn('+ عقد توظيف جديد','contract-new','','primary')+btn('سجل العقود','contracts')+'</div></div></div>');}}const profile=hr.querySelector('.hr-v209-profile-actions');if(profile&&!Q('m14ProfileContracts')){const b=document.createElement('button');b.id='m14ProfileContracts';b.type='button';b.className='btn';window.MoshLanguage ? window.MoshLanguage.setText(b,'عقود الموظف') : (b.textContent='عقود الموظف');b.onclick=()=>contracts(profileId());profile.append(b);}hr.querySelectorAll('.hr-profile-pane[data-pane="rewards"] .hr-data-table-wrap,.hr-profile-pane[data-pane="disciplinary"] .hr-data-table-wrap,.hr-profile-pane[data-pane="timeline"] .hr-timeline').forEach((e,i)=>wrap(e,'m14Archive'+i,'السجل المحفوظ — فتح / طيّ'));}
function profileId(){const text=hr.querySelector('.hr-v209-profile-person h2')?.textContent||'';return A(state.staffProfiles).find(p=>p.name===text)?.id||hrStaffEditingId||'';}
// Record cancellation is explicit; linked approvals are not silently erased.
async function removeRecord(kind,id){if(!permitted())return;const rows=kind==='leave'?S.leave:S.attendance,r=rows.find(x=>String(x.id)===String(id));if(!r)return;if(linked(r)){toast('هذا السجل مرتبط بموافقة محفوظة. افتح الطلب المرتبط لتصحيحه دون حذف مسار الموافقة.',true);return;}if(!await ask('حذف هذا السجل من ملف الموظف؟ يُعتمد الحذف عند حفظ وإغلاق الملف.'))return;rows.splice(rows.indexOf(r),1);mark(kind);pane(kind,kind==='leave'?leaveHtml(S.base):attendanceHtml(S.base));toast('أزيل السجل من القائمة. اضغط حفظ وإغلاق لاعتماد الحذف.');}
window.hrDeleteLeaveRecord=(pid,id)=>removeRecord('leave',id);window.hrDeleteAttendance=(pid,id)=>removeRecord('attendance',id);
async function deleteEmployee(id){if(window.MoshEmployees09)return window.MoshEmployees09.archive(id);toast('تعذر تحميل الأرشفة. حدّث الصفحة وأعد المحاولة.',true);return false;}
window.deleteStaffProfile=deleteEmployee;
// Global date check only blocks saving a malformed date; it does not clear existing data.
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||b.closest('#m14Confirm'))return;const code=b.getAttribute('onclick')||'';if(/save|submit|Save|Submit/.test(code)&&!dateValid(b.closest('.hr-profile-shell,.hr-pro-modal,.modal,.view')||document)){e.preventDefault();e.stopImmediatePropagation();}},true);
// Continue in the contract section below.
let C=null,contractFilter='',signSide='employee',signStrokes=[];
const contractFields=['company','companyRepresentative','companyAddress','employeeName','employeeNo','nationalId','employeeAddress','department','jobTitle','type','employmentType','workMode','startDate','endDate','probationMonths','salary','currency','payCycle','workHours','weeklyDays','annualLeave','workLocation','jurisdiction','duties','terms','noticeTerms','benefits','notes'];
function contractStatus(c){return c.status==='signed'?'موقّع من الطرفين':c.status==='archived'?'مؤرشف':c.signatures&&Object.keys(c.signatures).length?'بانتظار التوقيع الآخر':'مسودة';}
function contractListHtml(pid=''){const rows=A(state.employeeContracts).filter(c=>!pid||String(c.employeeId)===String(pid)).slice().sort((a,b)=>String(b.updatedAt).localeCompare(String(a.updatedAt)));return '<div class="m14"><div class="m14-head"><div><strong>'+(pid?(getStaffProfileById(pid)?.name?caption14('عقود '+getStaffProfileById(pid).name,'Contracts for '+getStaffProfileById(pid).name):caption14('عقود الموظف')):caption14('عقود الموظفين'))+'</strong><p><span data-mosh-language-label="Contracts are tracked separately from documents. You can create and renew multiple contracts while retaining previous versions."><span data-mosh-arabic-source>العقد مستقل عن الوثائق. يمكن إعداد أكثر من عقد وتجديده مع حفظ النسخ القديمة.</span></span></p></div>'+btn('+ عقد توظيف جديد','contract-new',pid,'primary')+'</div>'+fold('m14ContractList','العقود المسجلة',table(['رقم العقد','الموظف','النوع','المدة','الحالة','إجراءات'],rows.map(c=>'<tr><td>'+E(c.number)+'</td><td>'+E(c.employeeName)+'</td><td>'+E(c.type)+'</td><td><bdi>'+E(stamp(c.startDate))+'</bdi><small><bdi>'+E(stamp(c.endDate))+'</bdi></small></td><td>'+tag(c.status==='signed'?'approved':'pending',contractStatus(c))+'</td><td><div class="m14-actions">'+btn('معاينة','contract-preview',c.id)+btn(c.signatures&&Object.keys(c.signatures).length?'فتح':'تعديل','contract-edit',c.id)+btn('التوقيع','contract-sign',c.id)+btn('نسخة جديدة','contract-copy',c.id)+btn(c.status==='signed'?'أرشفة':'حذف','contract-remove',c.id,'m14-danger')+'</div></td></tr>').join(''),'لا توجد عقود مسجلة. ابدأ بإنشاء عقد للموظف.'),rows.length+' عقد',rows.length<5)+'<div class="m14-note info"><span data-mosh-language-label="Review these administrative drafts and enter your company&#39;s terms before signing. Drawn signatures are stored locally. This feature does not verify identity or provide certified electronic signatures."><span data-mosh-arabic-source>مسودات إدارية قابلة للمراجعة. أدخل شروط شركتك وتأكد من مراجعتها قبل توقيعها. التوقيع هنا مرسوم ومحفوظ محليًا؛ ليس خدمة تحقق هوية أو توقيعًا إلكترونيًا معتمدًا.</span></span></div></div>';}
function contracts(pid=''){contractFilter=pid;if(Q('staffWorkflowConfig')?.querySelector('.hr-profile-shell')&&hrStaffFormOpen){modal('عقود الموظف',contractListHtml(pid), '',true);return;}const h=Q('hrProContent');if(h){['hrAppContent','hrStaffConfigContent','hrStandaloneContent'].forEach(id=>{if(Q(id))Q(id).style.display='none';});h.style.display='block';h.innerHTML=contractListHtml(pid);Q('crumb').innerHTML='<b><span data-mosh-language-label="Human Resources"><span data-mosh-arabic-source>الموارد البشرية</span></span></b> / '+caption14('عقود الموظفين');}else modal('عقود الموظفين',contractListHtml(pid),'',true);}
async function newContract(pid=''){if(!permitted())return;if(!pid&&hrStaffFormOpen&&Q('staffName')){const n=value('staffName');if(!n){toast('اكتب اسم الموظف ثم احفظ ملفه قبل إنشاء العقد.',true);return;}if(!await ask('لإنشاء العقد، نحفظ بيانات الموظف الحالية أولاً ثم نفتح نموذج عقده. متابعة؟'))return;const result=await saveStaffProfile(hrStaffEditingId);if(result===false)return;pid=getStaffProfileByName(n)?.id||'';}if(!pid){const people=A(state.staffProfiles).filter(isStaffAssignable);modal('اختيار موظف للعقد','<div class="m14-grid">'+select('الموظف','m14ContractEmployee',[['','اختر موظفًا'],...people.map(p=>[p.id,p.name+' — '+(p.department||''),p.name+' — '+translated14(p.department||'')])],'')+'</div>',btn('متابعة إلى العقد','contract-select','','primary'));return;}const p=getStaffProfileById(pid);if(!p){toast('احفظ ملف الموظف أولاً.',true);return;}const number='HR-CON-'+String(A(state.employeeContracts).reduce((m,c)=>Math.max(m,num(String(c.number||'').match(/(\d+)$/)?.[1])),0)+1).padStart(5,'0');C={id:uid('HRC'),number,employeeId:p.id,company:p.company||'MOSH GROUP',companyRepresentative:'',companyAddress:'',employeeName:p.name,employeeNo:p.employeeNo||p.id,nationalId:p.nationalId||'',employeeAddress:p.address||'',department:p.department||'',jobTitle:p.jobTitle||'',type:p.contractType&&p.contractType!=='مشروع'?p.contractType:'دائم',employmentType:p.employmentType||'دوام كامل',workMode:p.workMode||'مكتبي',startDate:p.hireDate||today(),endDate:p.contractEndDate||'',probationMonths:p.probationMonths??3,salary:p.salary||p.baseSalary||'',currency:p.salaryCurrency||'USD',payCycle:'شهري',workHours:p.workdayHours||state.hrProSettings?.workdayHours||8,weeklyDays:'',annualLeave:p.annualLeaveDays??state.hrSettings?.annualLeaveDays??14,workLocation:p.branch||'',jurisdiction:p.country||'',duties:'',terms:'',noticeTerms:'',benefits:'',notes:'',status:'draft',createdAt:now(),createdBy:name(),updatedAt:now(),signatures:{},version:1};editContract();}
function editContract(id=''){if(id)C=clone(A(state.employeeContracts).find(x=>String(x.id)===String(id)));if(!C)return;if(window.MoshUI15)MoshUI15.contracts.ensure(C);const locked=Object.keys(C.signatures||{}).length>0||C.status==='archived';const html='<div class="m14-note info">'+E(C.number+' · '+C.employeeName)+(locked?' — العقد الذي يحمل توقيعًا غير قابل لتغيير محتواه؛ استخدم «نسخة جديدة».':' — مسودة قابلة للتحرير')+'</div>'+fold('m14CParties','الطرفان وبيانات الموظف','<div class="m14-grid">'+input('اسم الشركة','c14_company',C.company)+input('ممثل الشركة','c14_companyRepresentative',C.companyRepresentative)+input('عنوان الشركة','c14_companyAddress',C.companyAddress)+input('اسم الموظف','c14_employeeName',C.employeeName)+input('رقم الموظف','c14_employeeNo',C.employeeNo)+input('رقم الهوية / الجواز','c14_nationalId',C.nationalId)+input('عنوان الموظف','c14_employeeAddress',C.employeeAddress)+input('القسم','c14_department',C.department)+'</div>','',true)+fold('m14CWork','العمل والمدة والأجر','<div class="m14-grid">'+input('المسمى الوظيفي *','c14_jobTitle',C.jobTitle)+select('نوع العقد','c14_type',['دائم','مؤقت','تجربة','مستقل / فريلانس','تدريب'],C.type)+select('نوع التوظيف','c14_employmentType',['دوام كامل','دوام جزئي','متعاون'],C.employmentType)+select('طبيعة العمل','c14_workMode',['مكتبي','أونلاين / عن بُعد','فريلانس / مستقل','هجين'],C.workMode)+input('بداية العقد *','c14_startDate',C.startDate,'date')+input('انتهاء العقد (حسب النوع)','c14_endDate',C.endDate,'date')+input('مدة التجربة بالأشهر','c14_probationMonths',C.probationMonths,'number','min="0"')+input('الأجر المتفق عليه *','c14_salary',C.salary,'number','min="0" step="0.01"')+select('العملة','c14_currency',['USD','SYP','AED','SAR','EUR'],C.currency)+input('دورية صرف الأجر','c14_payCycle',C.payCycle)+input('ساعات اليوم','c14_workHours',C.workHours,'number','min="1" max="24"')+input('أيام العمل الأسبوعية','c14_weeklyDays',C.weeklyDays)+input('رصيد الإجازة السنوي بالأيام','c14_annualLeave',C.annualLeave,'number','min="0"')+input('موقع العمل','c14_workLocation',C.workLocation)+input('بلد العمل / جهة الاختصاص للمراجعة','c14_jurisdiction',C.jurisdiction)+'</div>','',true)+fold('m14CConditions','المهام وشروط الشركة',(window.MoshUI15?MoshUI15.contracts.fields(C,locked):'<div class="m14-grid">'+textArea('المهام والمسؤوليات','c14_duties',C.duties)+textArea('شروط الشركة','c14_terms',C.terms)+'</div>')+'<div class="m14-grid" style="margin-top:18px">'+textArea('فترة الإخطار وإنهاء العقد','c14_noticeTerms',C.noticeTerms)+textArea('البدلات والمزايا','c14_benefits',C.benefits)+textArea('ملاحظات إضافية','c14_notes',C.notes)+'</div>','',true);modal('عقد توظيف الموظف',html,(locked?'':btn('حفظ المسودة وإغلاق','contract-save','','primary'))+btn('معاينة / طباعة','contract-preview-draft')+(locked?btn('نسخة جديدة','contract-copy',C.id):''),true);if(locked)Q('m14Modal').querySelectorAll('input,textarea,select').forEach(e=>e.disabled=true);dates(Q('m14Modal'));}
function collectContract(){if(!C)return;contractFields.forEach(k=>{const e=Q('c14_'+k);if(e)C[k]=e.value.trim();});if(window.MoshUI15)MoshUI15.contracts.collect(C);}
function validContract(){if(window.MoshUI15&&!MoshUI15.contracts.validate(C))return false;if(!dateValid(Q('m14Modal')))return false;if(!C?.employeeId||!getStaffProfileById(C.employeeId)){toast('اختر موظفًا محفوظًا.',true);return false;}if(!C.employeeName||!C.company||!C.jobTitle||!iso(C.startDate)){toast('أكمل اسم الشركة والموظف والمسمى وتاريخ البداية.',true);return false;}if(C.endDate&&(!iso(C.endDate)||C.endDate<C.startDate)){toast('نهاية العقد يجب أن تكون بعد بدايته.',true);return false;}if(['مؤقت','تجربة','تدريب'].includes(C.type)&&!C.endDate){toast('حدد تاريخ نهاية للعقد المحدد المدة أو التجربة أو التدريب.',true);return false;}if(C.salary===''||num(C.salary,-1)<0||num(C.workHours)<1||num(C.workHours)>24){toast('أكمل الأجر وساعات العمل بقيم صحيحة.',true);return false;}return true;}
async function saveContract(close=true){if(!permitted())return false;collectContract();if(!validContract())return false;const stored=A(state.employeeContracts).find(c=>c.id===C.id);if(stored&&Object.keys(stored.signatures||{}).length){toast('العقد موقّع. أنشئ نسخة جديدة لتعديل الشروط.',true);return false;}C.updatedAt=now();C.updatedBy=name();const data=clone(C);const ok=await transaction(()=>{state.employeeContracts=A(state.employeeContracts);const i=state.employeeContracts.findIndex(c=>c.id===data.id);if(i<0)state.employeeContracts.push(data);else state.employeeContracts[i]=data;const p=getStaffProfileById(data.employeeId);p.auditTrail=A(p.auditTrail);p.auditTrail.push({time:now(),by:name(),text:'حفظ عقد التوظيف '+data.number});},'تم حفظ مسودة عقد الموظف.');if(ok&&close){closeModal();contracts(data.employeeId);}return ok;}
function signatureSvg(s){if(!s?.strokes?.length)return '<div style="height:75px;border-bottom:1px dotted #bbb"></div>';return '<svg class="m14-sign-svg" viewBox="0 0 600 180" xmlns="http://www.w3.org/2000/svg">'+s.strokes.map(ps=>'<polyline points="'+ps.map(p=>p.map(v=>Math.max(0,Math.min(600,Number(v)||0)).toFixed(1)).join(',')).join(' ')+'" fill="none" stroke="#172126" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>').join('')+'</svg>';}
function contractDoc(c){
  const value=raw=>E(raw||'—');
  const record=raw=>'<span data-mosh-record>'+value(raw)+'</span>';
  const choice=(raw,labels)=>Object.hasOwn(labels,raw)?caption14(raw,labels[raw]):record(raw);
  const count=(number,source,one,many)=>caption14(number+' '+source,number+' '+(Number(number)===1?one:many));
  const row=(a,b,x,y)=>'<tr><th>'+caption14(a)+'</th><td>'+b+'</td><th>'+caption14(x)+'</th><td>'+y+'</td></tr>';
  const department=window.MoshHR13?.departmentLabel(c.department)||value(c.department);
  const contractType=choice(c.type,{'دائم':'Permanent','مؤقت':'Temporary','تجربة':'Probationary','مستقل / فريلانس':'Freelance','تدريب':'Internship'});
  const workMode=choice(c.workMode,{'مكتبي':'On-site','أونلاين / عن بُعد':'Remote','فريلانس / مستقل':'Freelance','هجين':'Hybrid'});
  const employment=choice(c.employmentType,{'دوام كامل':'Full-time','دوام جزئي':'Part-time','متعاون':'Contractor'});
  const payCycle=choice(c.payCycle,{'شهري':'Monthly','أسبوعي':'Weekly','يومي':'Daily'});
  const sig=side=>{const s=c.signatures?.[side];return '<div><strong>'+(side==='employer'?caption14('الطرف الأول — الشركة','First Party — Company'):caption14('الطرف الثاني — الموظف','Second Party — Employee'))+'</strong>'+signatureSvg(s)+'<div>'+(s?.name?E(s.name):caption14('الاسم والتوقيع: .....................','Name and signature: .....................'))+'</div><small>'+(s?.at?E(stamp(s.at)+' · '+new Date(s.at).toLocaleTimeString('en-GB')):caption14('التاريخ: .....................','Date: .....................'))+'</small></div>';};return '<article class="m14-preview"><header><div><b>'+E(c.company)+'</b><h1><span data-mosh-language-label="Contract"><span data-mosh-arabic-source>عقد</span></span> '+(c.type==='مستقل / فريلانس'?caption14('تعاون مستقل','Freelance Services'):caption14('توظيف','Employment'))+'</h1></div><div><bdi>'+E(c.number)+'</bdi><br>'+caption14(contractStatus(c))+' <span data-mosh-language-label="· Version"><span data-mosh-arabic-source>· نسخة</span></span> '+E(c.version||1)+'</div></header><h2><span data-mosh-language-label="First: parties to the contract"><span data-mosh-arabic-source>أولًا: أطراف العقد</span></span></h2><p><span data-mosh-language-label="First party:"><span data-mosh-arabic-source>الطرف الأول:</span></span> '+E(c.company)+'<span data-mosh-language-label=", represented by"><span data-mosh-arabic-source>، ممثلًا بـ</span></span> '+E(c.companyRepresentative||'........................')+'<span data-mosh-language-label=", whose address is"><span data-mosh-arabic-source>، وعنوانه</span></span> '+E(c.companyAddress||'........................')+'.\n'+caption14('الطرف الثاني:','Second party:')+' '+E(c.employeeName)+'<span data-mosh-language-label=", employee no."><span data-mosh-arabic-source>، رقم الموظف</span></span> '+E(c.employeeNo)+'<span data-mosh-language-label=", identity or passport no."><span data-mosh-arabic-source>، رقم الهوية / الجواز</span></span> '+E(c.nationalId||'........................')+'<span data-mosh-language-label=", whose address is"><span data-mosh-arabic-source>، وعنوانه</span></span> '+E(c.employeeAddress||'........................')+'.</p><h2><span data-mosh-language-label="II: Agreed working data"><span data-mosh-arabic-source>ثانيًا: بيانات العمل المتفق عليها</span></span></h2><table>'+row('القسم',department,'المسمى',record(c.jobTitle))+row('نوع العقد',contractType,'طبيعة العمل',workMode)+row('البداية',value(stamp(c.startDate)),'النهاية',c.endDate?value(stamp(c.endDate)):caption14('غير محددة','Unspecified'))+row('نوع التوظيف',employment,'التجربة',count(c.probationMonths,'شهر','month','months'))+row('الأجر',value(c.salary+' '+c.currency),'الدورية',payCycle)+row('ساعات اليوم',value(c.workHours),'أيام الأسبوع',record(c.weeklyDays))+row('الإجازة السنوية',count(c.annualLeave,'يوم','day','days'),'الموقع',record(c.workLocation))+'</table><h2><span data-mosh-language-label="III. Functions and responsibilities"><span data-mosh-arabic-source>ثالثًا: المهام والمسؤوليات</span></span></h2>'+(window.MoshUI15?MoshUI15.contracts.document(c,'duty'):'<p>'+(c.duties?E(c.duties):caption14('تُستكمل قبل التوقيع.','To be completed before signing.'))+'</p>')+'<h2><span data-mosh-language-label="IV: Agreed conditions and policies"><span data-mosh-arabic-source>رابعًا: الشروط والسياسات المتفق عليها</span></span></h2>'+(window.MoshUI15?MoshUI15.contracts.document(c,'condition'):'<p>'+(c.terms?E(c.terms):caption14('تُستكمل قبل التوقيع.','To be completed before signing.'))+'</p>')+'<h2><span data-mosh-language-label="V. Allowances and benefits"><span data-mosh-arabic-source>خامسًا: البدلات والمزايا</span></span></h2><p>'+(c.benefits?E(c.benefits):caption14('لم تُذكر مزايا إضافية في هذه المسودة.','No additional benefits are listed in this draft.'))+'</p><h2><span data-mosh-language-label="Sixth: notification and termination of relationship"><span data-mosh-arabic-source>سادسًا: الإخطار وإنهاء العلاقة</span></span></h2><p>'+(c.noticeTerms?E(c.noticeTerms):caption14('تُستكمل الشروط قبل اعتماد العقد.','Complete the terms before approving the contract.'))+'</p>'+(c.notes?'<h2><span data-mosh-language-label="Additional Notes"><span data-mosh-arabic-source>ملاحظات إضافية</span></span></h2><p>'+E(c.notes)+'</p>':'')+'<p><span data-mosh-language-label="Country of employment/revision jurisdiction:"><span data-mosh-arabic-source>بلد العمل / جهة الاختصاص للمراجعة:</span></span> '+(c.jurisdiction?record(c.jurisdiction):caption14('غير محددة','Unspecified'))+'</p><h2><span data-mosh-language-label="Signature"><span data-mosh-arabic-source>التوقيع</span></span></h2><div class="m14-contract-signs">'+sig('employer')+sig('employee')+'</div><p style="font-size:10px;color:#555;margin-top:20px"><span data-mosh-language-label="This document was prepared in MOSH ERP. Drawn signatures are stored locally and do not independently verify the signers&#39; identities. Review the draft and its terms before approval."><span data-mosh-arabic-source>أُعدّ هذا المستند من MOSH ERP. التوقيعات المرسومة مسجلة ضمن النظام المحلي وليست تحققًا مستقلًا من هوية الأطراف. تُراجع المسودة وشروطها قبل اعتمادها.</span></span></p></article>';}
function previewContract(id=''){if(id)C=clone(A(state.employeeContracts).find(c=>c.id===id));else collectContract();if(!C)return;modal('معاينة عقد الموظف',contractDoc(C),btn('طباعة / حفظ PDF','contract-print','','primary')+btn('رجوع للعقد','contract-back'),true);}
function printContract(){if(!C)return;const f=document.createElement('iframe');f.style.cssText='position:fixed;width:1px;height:1px;right:0;bottom:0;border:0;';(window.MoshLanguage?window.MoshLanguage.writeUiAttribute(f,"title",window.MoshLanguage.uiCaption('نسخة العقد للطباعة',"Printable contract copy")):(f.title='نسخة العقد للطباعة'));document.body.append(f);const css='.m14-preview,.m14-preview *{color:#000!important;-webkit-text-fill-color:#000!important;text-shadow:none!important}.m14-preview th,.m14-preview td{background:#fff!important}.m14-preview h3{font-size:13px;break-after:avoid}body{margin:0;font-family:Arial,sans-serif;color:#000}*{box-sizing:border-box}.m14-preview{padding:0;font-size:12px;line-height:1.85}.m14-preview h1{font-size:21px}.m14-preview h2{font-size:15px;border-bottom:1px solid #aaa;margin-top:18px;break-after:avoid}.m14-preview p{white-space:pre-wrap}.m14-preview table{width:100%;border-collapse:collapse;font-size:11px}.m14-preview th,.m14-preview td{border:1px solid #bbb;padding:6px;text-align:right}.m14-preview header{display:flex;justify-content:space-between}.m14-contract-signs{display:flex;gap:40px;break-inside:avoid}.m14-contract-signs>div{width:50%}.m14-sign-svg{width:100%;height:75px}tr{break-inside:avoid}@page{size:A4;margin:16mm 15mm}';const paper=(window.MoshStationery?.wrap?window.MoshStationery.wrap(contractDoc(C),'عقد موظف'):contractDoc(C)),stationeryCss=window.MoshStationery?.printCss||'';f.srcdoc='<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>'+E(C.number)+'</title><style>'+css+stationeryCss+'</style></head><body>'+paper+'</body></html>';f.onload=()=>{setTimeout(()=>{try{f.contentWindow.focus();f.contentWindow.print();}catch(e){toast('افتح التطبيق بمتصفح خارجي للطباعة ثم اختر حفظ PDF.',true);}setTimeout(()=>f.remove(),60000);},150);};}
function signatureDialog(id){C=clone(A(state.employeeContracts).find(c=>c.id===id));if(!C)return;if(C.status==='archived'){toast('العقد مؤرشف.',true);return;}if(!C.duties||!C.terms||!C.noticeTerms){toast('أكمل المهام وشروط الشركة وشروط الإخطار قبل تسجيل التوقيع.',true);editContract(C.id);return;}signSide=C.signatures?.employer?'employee':'employer';signStrokes=[];modal('تسجيل توقيع على العقد','<div class="m14-note info">'+E(C.number+' — '+C.employeeName)+'<br><span data-mosh-language-label="The contract text locks once the first signature is saved. Further changes require a new version and signature."><span data-mosh-arabic-source>بمجرد حفظ أول توقيع يُقفل نص العقد. أي تغيير لاحق يتطلب نسخة جديدة وتوقيعًا جديدًا.</span></span></div><div class="m14-grid">'+select('الطرف الموقع','m14SignSide',[['employer','ممثل الشركة'],['employee','الموظف']],signSide)+input('اسم صاحب التوقيع','m14SignName',signSide==='employee'?C.employeeName:C.companyRepresentative)+'</div><div class="m14-sign-box" style="margin-top:15px"><canvas id="m14SignCanvas" width="600" height="180" aria-label="ارسم التوقيع هنا" data-mosh-language-attributes="{&quot;aria-label&quot;:[&quot;ارسم التوقيع هنا&quot;,&quot;Draw your signature here&quot;]}"></canvas><div class="m14-actions">'+btn('مسح الرسم','sign-clear')+'</div></div><label><input type="checkbox" id="m14SignConsent"> <span data-mosh-language-label="I confirm that I have reviewed the contract and that this is the named party&#39;s signature."><span data-mosh-arabic-source>أؤكد الاطلاع على العقد وأن هذا توقيع الطرف المحدد.</span></span></label><small style="display:block"><span data-mosh-language-label="This signature is recorded locally. The system does not verify the signer&#39;s identity."><span data-mosh-arabic-source>هذا تسجيل محلي؛ لا يتحقق النظام من هوية الموقّع.</span></span></small>',btn('حفظ التوقيع','sign-save','','primary'),true);const c=Q('m14SignCanvas'),ctx=c.getContext('2d');let line=null;ctx.strokeStyle='#172126';ctx.lineWidth=2.5;ctx.lineCap='round';const point=e=>{const b=c.getBoundingClientRect();return [Math.max(0,Math.min(600,(e.clientX-b.left)*600/b.width)),Math.max(0,Math.min(180,(e.clientY-b.top)*180/b.height))];};c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);line=[point(e)];signStrokes.push(line);ctx.beginPath();ctx.moveTo(...line[0]);};c.onpointermove=e=>{if(!line)return;const p=point(e);line.push(p);ctx.lineTo(...p);ctx.stroke();};c.onpointerup=c.onpointercancel=()=>line=null;Q('m14SignSide').onchange=()=>{signSide=value('m14SignSide');Q('m14SignName').value=signSide==='employee'?C.employeeName:C.companyRepresentative;signStrokes=[];ctx.clearRect(0,0,600,180);};}
async function saveSignature(){if(!permitted())return;if(!value('m14SignName')||!Q('m14SignConsent')?.checked||signStrokes.reduce((n,l)=>n+l.length,0)<3){toast('أدخل اسم الموقّع وارسم التوقيع ثم أكد الاطلاع.',true);return;}const side=value('m14SignSide'),stored=A(state.employeeContracts).find(c=>c.id===C.id);if(!stored||stored.status==='archived'||stored.signatures?.[side]){toast('هذا الطرف وقّع سابقًا أو العقد غير متاح. لا يُستبدل توقيع محفوظ.',true);return;}const sig={name:value('m14SignName'),at:now(),recordedBy:name(),strokes:clone(signStrokes)};const ok=await transaction(()=>{stored.signatures=stored.signatures||{};stored.signatures[side]=sig;stored.status=stored.signatures.employer&&stored.signatures.employee?'signed':'pending_signature';stored.updatedAt=now();const p=getStaffProfileById(stored.employeeId);p.auditTrail=A(p.auditTrail);p.auditTrail.push({time:now(),by:name(),text:'تسجيل توقيع '+(side==='employee'?'الموظف':'ممثل الشركة')+' على العقد '+stored.number});},'تم حفظ التوقيع وقفل نص العقد.');if(ok)previewContract(stored.id);}
async function removeContract(id){if(!permitted())return;const c=A(state.employeeContracts).find(x=>x.id===id);if(!c)return;const signed=Object.keys(c.signatures||{}).length>0;if(!await ask(signed?'أرشفة العقد الموقّع مع الاحتفاظ بالتوقيعات والنسخة؟':'حذف مسودة العقد '+c.number+'؟'))return;const ok=await transaction(()=>{if(signed)c.status='archived';else state.employeeContracts=state.employeeContracts.filter(x=>x.id!==id);},signed?'تمت أرشفة العقد دون حذف التوقيعات.':'تم حذف مسودة العقد.');if(ok)contracts(c.employeeId);}
function copyContract(id){const c=A(state.employeeContracts).find(x=>x.id===id);if(!c)return;C=clone(c);C.id=uid('HRC');C.number=c.number+'-V'+(num(c.version,1)+1)+'-'+String(Date.now()).slice(-4);C.parentContractId=c.id;C.version=num(c.version,1)+1;C.signatures={};C.status='draft';C.createdAt=now();C.createdBy=name();editContract();}
let evalContext=null;
function evalEdit(arg){if(!permitted())return;const [pid,id]=arg.split('|'),p=getStaffProfileById(pid),r=A(p?.evaluationRecords).find(x=>String(x.id)===id);if(!r)return;evalContext={pid,id};modal('تعديل تقييم الموظف','<div class="m14-grid">'+input('تاريخ التقييم','m14EvalDate',r.date||today(),'date')+input('النتيجة من 100','m14EvalScore',r.score??r.rating??'','number','min="0" max="100"')+textArea('ملاحظات التقييم','m14EvalNote',r.note||r.notes||'')+'</div>',btn('حفظ وإغلاق','eval-save','','primary'));}
async function evalSave(){if(!evalContext||!dateValid(Q('m14Modal')))return;const {pid,id}=evalContext,p=getStaffProfileById(pid),r=A(p?.evaluationRecords).find(x=>String(x.id)===id),score=value('m14EvalScore');if(!r||score===''||num(score,-1)<0||num(score)>100||!iso(value('m14EvalDate'))){toast('تحقق من التاريخ والنتيجة بين 0 و100.',true);return;}const ok=await transaction(()=>Object.assign(r,{date:value('m14EvalDate'),score:num(score),note:value('m14EvalNote'),updatedAt:now(),updatedBy:name()}));if(ok){if(S?.id===pid)S.base.evaluationRecords=clone(p.evaluationRecords);closeModal();pane('performance',perfHtml(p));}}
async function evalRemove(arg){if(!permitted())return;const [pid,id]=arg.split('|'),p=getStaffProfileById(pid);if(!p||!await ask('حذف هذا التقييم؟'))return;const ok=await transaction(()=>{p.evaluationRecords=A(p.evaluationRecords).filter(x=>String(x.id)!==id);});if(ok){if(S?.id===pid)S.base.evaluationRecords=clone(p.evaluationRecords);pane('performance',perfHtml(p));}}
// Document preview links work from both the profile and its editor.
window.openStaffDocument=async function(key,filename='',download=false){if(!download)return MoshPreview.open(key);try{const r=await getAttachmentRecord(key);if(!r?.blob)throw Error('المرفق غير موجود في هذا المتصفح');return fileDownload(r.blob,filename||r.name);}catch(e){toast('تعذر الوصول للمرفق: '+e.message,true);}};
function fileDownload(blob,filename){const url=URL.createObjectURL(blob);modal('تحميل الوثيقة','<p><span data-mosh-language-label="The file is ready. Select the link below to download it."><span data-mosh-arabic-source>الملف جاهز. اضغط على الرابط أدناه لحفظه على جهازك.</span></span></p><div class="m14-actions"><a class="btn primary" href="'+url+'" download="'+E(filename||'document')+'"><span data-mosh-language-label="Download"><span data-mosh-arabic-source>تحميل</span></span> '+E(filename||'الوثيقة')+'</a><a class="btn" href="'+url+'" target="_blank" rel="noopener"><span data-mosh-language-label="Open the File to Save It From Your Browser"><span data-mosh-arabic-source>فتح الملف للحفظ من المتصفح</span></span></a></div><p class="m14-footer-note"><span data-mosh-language-label="If the chat preview blocks the download, open the application file directly in your browser. Keep the browser data because the files are stored there."><span data-mosh-arabic-source>إن منعت معاينة المحادثة التنزيل، افتح ملف التطبيق مباشرة في المتصفح. لا تحذف بيانات المتصفح لأن الملفات محفوظة فيه.</span></span></p>');setTimeout(()=>URL.revokeObjectURL(url),180000);}
window.deleteStaffDocument=async function(pid,id){if(!permitted())return;const p=getStaffProfileById(pid),r=A(p?.documents).find(x=>String(x.id)===String(id));if(!p||!r||!await ask('حذف الوثيقة «'+(r.title||r.name)+'» من ملف الموظف؟'))return;const ok=await transaction(()=>{p.documents=p.documents.filter(x=>String(x.id)!==String(id));p.auditTrail=A(p.auditTrail);p.auditTrail.push({time:now(),by:name(),text:'حذف وثيقة '+(r.title||r.name)});},'تم حذف بيانات الوثيقة.');if(ok){if(typeof MoshStaffDocs13A?.reset==='function')MoshStaffDocs13A.reset();openStaffEmployeeForm(pid);setTimeout(()=>switchHrEmployeeTab('documents'),100);}};
// Existing disciplinary records: explicitly confirm deletion and preserve audit history.
window.hrDeleteDisciplinary=async function(pid,id){if(!permitted())return;const p=getStaffProfileById(pid),r=A(p?.disciplinaryRecords).find(x=>String(x.id)===String(id));if(!r)return;if(!await ask('إلغاء الإجراء الوظيفي مع إبقاء أثره في سجل التغييرات؟'))return;const ok=await transaction(()=>{p.auditTrail=A(p.auditTrail);p.auditTrail.push({time:now(),by:name(),text:'إلغاء إجراء '+(r.reason||r.level)});p.disciplinaryRecords=p.disciplinaryRecords.filter(x=>String(x.id)!==String(id));A(state.hrApprovals).filter(a=>String(a.sourceId)===String(id)&&a.status==='pending').forEach(a=>{a.status='cancelled';});});if(ok){pane('disciplinary',hrDisciplinaryPaneHtml(p));decorate();}};
let discContext=null;
function discEdit(pid,id){if(!permitted())return;const p=getStaffProfileById(pid),r=A(p?.disciplinaryRecords).find(x=>String(x.id)===String(id));if(!r)return;discContext={pid,id};modal('تعديل تفاصيل الإجراء','<div class="m14-grid">'+input('تاريخ الواقعة','m14DiscDate',r.incidentDate||today(),'date')+textArea('السبب','m14DiscReason',r.reason||'')+textArea('رد الموظف','m14DiscResponse',r.employeeResponse||'')+'</div><p><span data-mosh-language-label="The action level and approval workflow stay the same. Changing the level requires a new action."><span data-mosh-arabic-source>يبقى مستوى الإجراء ومسار اعتماده كما هو. تعديل المستوى يتطلب إجراءً جديدًا.</span></span></p>',btn('حفظ التعديل','disc-save','','primary'));}
async function saveDisc(){if(!discContext||!dateValid(Q('m14Modal'))||!value('m14DiscReason')){toast('اكتب السبب وتأكد من التاريخ.',true);return;}const p=getStaffProfileById(discContext.pid),r=A(p?.disciplinaryRecords).find(x=>String(x.id)===String(discContext.id));if(!r)return;const ok=await transaction(()=>{p.auditTrail=A(p.auditTrail);p.auditTrail.push({time:now(),by:name(),text:'تعديل وصف الإجراء '+r.id});r.incidentDate=value('m14DiscDate');r.reason=value('m14DiscReason');r.employeeResponse=value('m14DiscResponse');r.updatedAt=now();});if(ok){closeModal();pane('disciplinary',hrDisciplinaryPaneHtml(p));decorate();}}
const originalDisciplinary=window.hrDisciplinaryPaneHtml;window.hrDisciplinaryPaneHtml=function(p){let s=originalDisciplinary(p);if(!p)return s;const box=document.createElement('div');box.innerHTML=s;box.querySelectorAll('button[onclick^="hrDeleteDisciplinary"]').forEach(b=>{const m=b.getAttribute('onclick').match(/'([^']+)'/g);if(m?.length>=2)b.insertAdjacentHTML('beforebegin',btn('تعديل','disc-edit',p.id+'|'+m[1].slice(1,-1)));});return box.innerHTML;};
// Event delegation remains in one place; actions never depend on native confirm dialogs.
document.addEventListener('click',async e=>{const b=e.target.closest('[data-m14]');if(!b)return;e.preventDefault();const act=b.dataset.m14,arg=b.dataset.arg||'';try{
 if(act==='close')closeModal();
 else if(act==='documents-section')documentSection(arg);
 else if(act==='custody-edit')editCustody(arg);
 else if(act==='custody-it')await window.MoshIT31.openEmployeeIssue(arg);
 else if(act==='custody-warehouse')await window.MoshOps18.openEmployeeIssue(arg);
 else if(act==='asset-add'){
  if(!S||!canEditCustody(getStaffProfileById(S.id)||S.base))return;
  collectAssets();
  S.assets.push({id:uid('ASSET'),source:'hr',type:assetTypes.includes(arg)?arg:'أخرى',name:'',serial:'',issuedDate:today(),status:'مسلمة',notes:''});
  mark('assets');renderAssets();Q('a14name'+(S.assets.length-1))?.focus();
 }
 else if(act==='asset-remove'){
  if(!S||!canEditCustody(getStaffProfileById(S.id)||S.base))return;
  collectAssets();
  const snapshot=S,index=num(arg),record=S.assets[index];
  if(record&&await ask('حذف هذه العهدة من قائمة الموظف؟ يعتمد التغيير عند حفظ الملف.')&&S===snapshot&&S.assets[index]===record){
   S.assets.splice(index,1);mark('assets');renderAssets();
  }
 }
 else if(act==='leave-policy'){S.annual=Math.max(0,num(value('m14Annual')));S.cycle=value('m14Cycle');S.opening=num(value('m14Opening'));mark('leave');pane('leave',leaveHtml(S.base));}
 else if(act==='leave-form')leaveForm();
 else if(act==='leave-edit'){const r=S.leave.find(x=>x.id===arg);if(linked(r))toast('التعديل على سجل مرتبط بموافقة يتم من طلبه الأصلي.',true);else leaveForm(arg);}
 else if(act==='leave-stage')stageLeave();
 else if(act==='leave-remove')await removeRecord('leave',arg);
 else if(act==='att-form')attendanceForm();
 else if(act==='att-edit'){const r=S.attendance.find(x=>x.id===arg);if(linked(r))toast('هذا تصحيح دوام معتمد من طلب. افتح طلب التصحيح لتعديل المسار.',true);else attendanceForm(arg);}
 else if(act==='att-stage')stageAttendance();
 else if(act==='att-remove')await removeRecord('attendance',arg);
 else if(act==='record-cancel'){Q(arg==='leave'?'m14LeaveForm':'m14AttForm').innerHTML='';}
 else if(act==='task'){closeModal();return openAppWith('tasks',()=>openTaskDetailsFromAll(arg));}
 else if(act==='employee-edit')openStaffEmployeeForm(arg);
 else if(act==='employee-remove')await deleteEmployee(arg);
 else if(act==='contracts')contracts(arg);
 else if(act==='contract-new')await newContract(arg);
 else if(act==='contract-select'){const id=value('m14ContractEmployee');if(!id)toast('اختر الموظف.',true);else await newContract(id);}
 else if(act==='contract-edit')editContract(arg);
 else if(act==='contract-save')await saveContract();
 else if(act==='contract-preview')previewContract(arg);
 else if(act==='contract-preview-draft'){collectContract();previewContract();}
 else if(act==='contract-back')editContract();
 else if(act==='contract-print')printContract();
 else if(act==='contract-copy')copyContract(arg);
 else if(act==='contract-remove')await removeContract(arg);
 else if(act==='contract-sign')signatureDialog(arg);
 else if(act==='sign-clear'){signStrokes=[];Q('m14SignCanvas').getContext('2d').clearRect(0,0,600,180);}
 else if(act==='sign-save')await saveSignature();
 else if(act==='eval-edit')evalEdit(arg);
 else if(act==='eval-save')await evalSave();
 else if(act==='eval-remove')await evalRemove(arg);
 else if(act==='disc-edit'){const [pid,id]=arg.split('|');discEdit(pid,id);}
 else if(act==='disc-save')await saveDisc();
 }catch(err){console.error('MOSH HR14 action',act,err);toast('تعذر تنفيذ الإجراء. لم يظهر تأكيد حفظ. '+String(err.message||err),true);}});
hr.addEventListener('input',e=>{if(!S)return;if(/^a14/.test(e.target.id)){collectAssets();mark('assets');}});
// Keep drafts current when the employment start date changes, without rebuilding the form.
hr.addEventListener('change',e=>{if(S&&['staffName','staffHireDate'].includes(e.target.id)){pane('leave',leaveHtml(S.base));}});
window.MoshHR14={version:'14.0+15',v15Current:()=>C,v15Collect:collectContract,ask,toast,dates,dateValid,parseDisplay,stamp,monthsBetween,balance,contracts,newContract,editContract,previewContract,contractDoc,performance,fileDownload,closeModal,custodySummary,refresh:decorate};
dates();decorate();
})();
