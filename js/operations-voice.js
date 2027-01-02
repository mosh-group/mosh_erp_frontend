/* One voice note per request. The recorder, object URL and playback belong
 * to this dialog only, never to a shared account or a queued background job. */
(() => {
  'use strict';
  const formats={'audio/webm':'webm','audio/mp4':'m4a','audio/ogg':'ogg'};
  const limit=2*1024*1024;
  const timestamp=seconds=>[Math.floor(seconds/60),Math.floor(seconds%60)].map(n=>String(n).padStart(2,'0')).join(':');
  const release=stream=>stream?.getTracks().forEach(track=>track.stop());

  function attach(host,{tr,icon,button,live,report,download,onRecording}) {
    const form=download?null:host.closest('form'),send=form?.querySelector('[type=submit]');
    const entry=form?.elements.details,placeholder=entry?.placeholder;
    const valid=()=>!destroyed && live();
    let destroyed=false,recording=false,recorder,timer,stream,file,url,audio,loading=false;
    const failure=tr('تعذّر تسجيل الصوت. حاول مجدداً أو اكتب المطلوب.','Unable to record. Try again or type your request.');
    const tooBig=tr('تجاوز التسجيل 2 ميغابايت. سجّل مقطعاً أقصر.','Recording exceeds 2 MB. Record a shorter message.');
    const label=tr('تشغيل التسجيل','Play recording');
    const busy=value=>{
      recording=value;
      if(onRecording)onRecording(value);
      else send.disabled=value;
    };
    function releaseMic() {
      clearInterval(timer);
      if(recorder){
        recorder.ondataavailable=recorder.onstop=recorder.onerror=null;
        if(recorder.state!=='inactive')try{recorder.stop();}catch{}
        recorder=null;
      }
      release(stream);
      stream=null;
    }
    function releasePlayer() {
      if(audio){
        audio.pause();
        audio.removeAttribute('src');
        audio.load();
        audio=null;
      }
      if(url)URL.revokeObjectURL(url);
      file=url=null;
    }
    function reset(msg='') {
      releaseMic();
      releasePlayer();
      if(!valid())return;
      busy(false);
      entry.placeholder=placeholder;
      host.innerHTML=button('voice-start',icon('mic')+tr('تسجيل صوتي','Record voice'),'or-accent');
      report(msg);
    }
    function stop() {
      if(recorder?.state!=='recording')return;
      clearInterval(timer);
      host.textContent=tr('جارٍ تجهيز التسجيل…','Preparing recording…');
      try{recorder.stop();}catch{reset(failure);}
    }
    async function start() {
      if(recording||file||!form)return;
      if(!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder)
        return reset(tr('التسجيل غير متاح في هذا المتصفح. يمكنك كتابة المطلوب.','Recording is not available in this browser. You can type your request.'));
      report('');
      busy(true);
      host.textContent=tr('بانتظار إذن الميكروفون…','Waiting for microphone access…');
      try{
        const source=await navigator.mediaDevices.getUserMedia({audio:true,video:false});
        if(!valid()){release(source);return;}
        stream=source;
        const mimeType=['audio/webm;codecs=opus','audio/mp4','audio/ogg;codecs=opus','audio/webm'].find(m=>MediaRecorder.isTypeSupported?.(m));
        const current=recorder=new MediaRecorder(source,{audioBitsPerSecond:48000,...(mimeType?{mimeType}:{})});
        const chunks=[],begin=performance.now();
        let bytes=0,autoStopped=false;
        current.onerror=()=>reset(failure);
        current.ondataavailable=e=>{
          if(!e.data?.size || !valid())return;
          bytes+=e.data.size;
          if(bytes>limit)return reset(tooBig);
          chunks.push(e.data);
          if(bytes>limit-65536 && current.state==='recording'){autoStopped=true;stop();}
        };
        current.onstop=()=>{
          const mime=(current.mimeType||chunks[0]?.type||mimeType||'').split(';')[0].toLowerCase();
          releaseMic();
          if(!valid())return;
          if(!bytes || !Object.hasOwn(formats,mime))return reset(failure);
          file=new File(chunks,'voice.'+formats[mime],{type:mime});
          entry.placeholder=tr('أضف ملاحظة مع التسجيل (اختياري)','Add a note (optional)');
          busy(false);
          player(file,(performance.now()-begin)/1000);
          if(autoStopped)report(tr('توقّف التسجيل لاقترابه من حد 2 ميغابايت. راجعه قبل الإرسال.','Recording stopped near the 2 MB limit. Review before sending.'));
        };
        current.start(500);
        host.innerHTML='<span class="or-recording">'+tr('جارٍ التسجيل','Recording')+' <bdi dir="ltr">00:00</bdi></span>'+
          button('voice-stop',icon('stop')+tr('إيقاف التسجيل','Stop recording'),'or-danger');
        const clock=host.querySelector('bdi');
        timer=setInterval(()=>{
          if(!valid()){releaseMic();return;}
          clock.textContent=timestamp((performance.now()-begin)/1000);
        },250);
      }catch(e){
        reset(e.name==='NotAllowedError'?tr('اسمح باستخدام الميكروفون للتسجيل أو اكتب المطلوب.','Allow microphone access to record or type your request.'):failure);
      }
    }

    // Use real peaks if the browser can decode the file. Some MediaRecorder
    // formats have no duration header, so the decoded duration is useful too.
    async function waveform(blob,media,canvas) {
      if(!window.OfflineAudioContext)return;
      try{
        const data=await new OfflineAudioContext(1,1,8000).decodeAudioData(await blob.arrayBuffer());
        if(audio!==media || !valid())return;
        const values=data.getChannelData(0),ctx=canvas.getContext('2d');
        const count=100,step=Math.ceil(values.length/count);
        ctx.fillStyle=getComputedStyle(canvas).color;
        for(let i=0;i<count;i++){
          let peak=0;
          for(let j=i*step;j<Math.min((i+1)*step,values.length);j++)peak=Math.max(peak,Math.abs(values[j]));
          const h=2+Math.sqrt(peak)*26;
          ctx.fillRect(i*4,15-h/2,2,h);
        }
        canvas.hidden=false;
        return data.duration;
      }catch{ /* Browsers without a matching Web Audio decoder can still play the clip. */ }
    }
    function player(blob,duration=0) {
      host.innerHTML=button('voice-play',icon('play'),'or-play','','aria-label="'+label+'"')+
        '<div class="or-track"><canvas width="400" height="30" hidden></canvas>'+
        '<input type="range" dir="ltr" min="0" max="1000" value="0" aria-label="'+tr('موضع التشغيل','Playback position')+'"></div>'+
        '<bdi dir="ltr">'+timestamp(duration)+'</bdi><audio preload="metadata"></audio>'+
        (form?button('voice-delete',icon('trash'),'or-icon','','aria-label="'+tr('حذف التسجيل','Delete recording')+'"'):'');
      const media=audio=host.querySelector('audio'),clock=host.querySelector('bdi');
      const range=host.querySelector('input'),toggle=host.querySelector('button');
      const paint=()=>{
        if(audio!==media)return;
        const length=Number.isFinite(media.duration)?media.duration:duration;
        range.value=length?1000*media.currentTime/length:0;
        clock.textContent=timestamp(media.ended||!media.currentTime?length:media.currentTime);
      };
      range.oninput=()=>{
        const length=Number.isFinite(media.duration)?media.duration:duration;
        if(length)media.currentTime=Number(range.value)*length/1000;
      };
      media.ontimeupdate=media.ondurationchange=paint;
      media.onpause=media.onplay=media.onended=()=>{
        toggle.innerHTML=icon(media.paused?'play':'pause');
        toggle.setAttribute('aria-label',media.paused?label:tr('إيقاف مؤقت','Pause'));
        paint();
      };
      media.src=url=URL.createObjectURL(blob);
      waveform(blob,media,host.querySelector('canvas')).then(length=>{if(length){duration=length;paint();}});
    }
    async function play() {
      if(loading||recording)return;
      if(audio&&!audio.paused){audio.pause();return;}
      loading=true;
      report('');
      try{
        if(!audio && download){
          host.textContent=tr('جارٍ تحميل التسجيل…','Loading recording…');
          const blob=await download();
          if(!valid())return;
          if(!blob.size || !Object.hasOwn(formats,blob.type.split(';')[0]))throw new Error();
          player(blob);
        }
        await audio.play();
      }catch{
        if(!valid() || (!audio && !download))return;
        if(!audio)showDownload();
        report(tr('تعذّر تشغيل التسجيل. حاول مجدداً.','Could not play the recording. Try again.'));
      }finally{loading=false;}
    }
    function showDownload(){
      host.innerHTML=button('voice-play',icon('play')+label,'or-accent');
    }
    if(download)showDownload();
    else reset();
    return {
      get file(){return file;},
      get recording(){return recording;},
      handle(action){
        if(action==='voice-play')return play();
        if(!form)return;
        if(action==='voice-start')return start();
        if(action==='voice-stop')return stop();
        if(action==='voice-delete')reset();
      },
      destroy(){destroyed=true;releaseMic();releasePlayer();}
    };
  }
  window.MoshRequestVoice={attach};
})();
