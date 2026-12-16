(function(){
 'use strict';
 // The dashboard and its prayer schedule share the same city and server clock.
 const timeZone = 'Asia/Damascus';
 const clock = new Intl.DateTimeFormat('en-US',{timeZone,hour:'numeric',minute:'2-digit',hour12:true});
 const dates = ['ar-SY-u-nu-latn','en-GB'].map(locale=>new Intl.DateTimeFormat(locale,{
   timeZone,weekday:'long',year:'numeric',month:'long',day:'numeric'
 }));

 function updateDashboardClock(){
   const face = document.getElementById('dashboardLiveTime');
   if (!face || document.hidden) return;
   const now = window.MoshApi?.serverNow?.() ?? Date.now();
   const english = document.documentElement.lang === 'en';
   const key = Math.floor(now / 60000) + ':' + english;
   if (face.dataset.minute === key) return;
   const parts = clock.formatToParts(now);
   const period = parts.find(part=>part.type==='dayPeriod').value;
   const digits = document.createElement('bdi');
   digits.textContent = parts.filter(part=>part.type!=='dayPeriod').map(part=>part.value).join('').trim();
   const suffix = document.createElement('span');
   suffix.className = 'clock-period';
   suffix.textContent = english ? period : (period==='AM' ? 'ص' : 'م');
   face.replaceChildren(digits,' ',suffix);
   document.getElementById('dashboardLiveDate').textContent = dates[Number(english)].format(now);
   face.dataset.minute = key;
 }
 updateDashboardClock();
 for (const event of ['mosh:page-mounted','mosh:interface-language','visibilitychange']) {
   document.addEventListener(event,updateDashboardClock);
 }
 setInterval(updateDashboardClock,1000);
})();
