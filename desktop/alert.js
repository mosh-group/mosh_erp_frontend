'use strict';

const windowApi = window.MoshAlertWindow;
const title = document.getElementById('alertTitle');
const body = document.getElementById('alertBody');
const open = document.getElementById('alertOpen');
const dismiss = document.getElementById('alertDismiss');
let audio;

async function playChime() {
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') await audio.resume();
    const start = audio.currentTime;
    for (const [frequency, delay] of [[660, 0], [880, 0.14]]) {
      const at = start + delay;
      const tone = audio.createOscillator();
      const volume = audio.createGain();
      tone.frequency.value = frequency;
      volume.gain.setValueAtTime(0.001, at);
      volume.gain.exponentialRampToValueAtTime(0.18, at + 0.025);
      volume.gain.exponentialRampToValueAtTime(0.001, at + 0.23);
      tone.connect(volume);
      volume.connect(audio.destination);
      tone.start(at);
      tone.stop(at + 0.24);
    }
  } catch (_) {
    // The visual alert remains available if the OS audio device is unavailable.
  }
}

windowApi.onShow(alert => {
  const english = alert.language === 'en';
  document.documentElement.lang = english ? 'en' : 'ar';
  document.documentElement.dir = english ? 'ltr' : 'rtl';
  title.textContent = alert.title;
  body.textContent = alert.body;
  open.textContent = english ? 'Open MOSH' : 'فتح MOSH';
  dismiss.textContent = english ? 'Dismiss' : 'إغلاق';
  if (alert.sound === true) void playChime();
});

open.addEventListener('click', () => windowApi.open());
dismiss.addEventListener('click', () => windowApi.dismiss());
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !event.repeat) windowApi.dismiss();
});
