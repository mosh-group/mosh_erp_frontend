const kinds = new Set(['task', 'deadline', 'mail', 'chat', 'prayer', 'notice']);
const prayers = {
  fajr: ['الفجر', 'Fajr'],
  dhuhr: ['الظهر', 'Dhuhr'],
  asr: ['العصر', 'Asr'],
  maghrib: ['المغرب', 'Maghrib'],
  isha: ['العشاء', 'Isha'],
};
const titles = {
  task: ['لديك مهمة جديدة أو تحديث على مهمة', 'New task or task update'],
  deadline: ['اقترب موعد تسليم المهمة', 'Task deadline approaching'],
  chat: ['لديك رسالة جديدة', 'You have a new message'],
  mail: ['لديك بريد جديد', 'You have new mail'],
  notice: ['لديك إشعار جديد', 'You have a new notification'],
};

function appUrl(value) {
  try {
    const url = new URL(value);
    if (url.username || url.password) return null;
    if (url.protocol === 'https:') return url;
    if (url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) return url;
  } catch { /* An invalid URL cannot be used to connect. */ }
  return null;
}

function present(payload) {
  if (typeof payload?.id !== 'string' || !/^[A-Za-z0-9_.:/-]{1,240}$/.test(payload.id) || !kinds.has(payload.kind)) return null;
  const language = payload.language === 'en' ? 'en' : 'ar';
  const index = language === 'en' ? 1 : 0;
  const kind = payload.kind;
  let title = titles[kind]?.[index];
  let body = ['افتح MOSH لعرض التفاصيل.', 'Open MOSH to see the details.'][index];
  if (kind === 'task' && payload.variant === 'assignment') {
    title = ['لديك مهمة جديدة', 'You have a new task'][index];
  }
  if (kind === 'prayer') {
    const [key, phase] = typeof payload.variant === 'string' ? payload.variant.split(':') : [];
    const prayer = Object.hasOwn(prayers, key) ? prayers[key] : null;
    if (!prayer || !['start', 'ending'].includes(phase)) return null;
    title = phase === 'ending'
      ? ['بقيت خمس دقائق على نهاية وقت الصلاة', 'Five minutes left in the prayer window'][index]
      : ['دخل وقت الصلاة', 'Prayer time has started'][index];
    body = ['صلاة ' + prayer[0], prayer[1] + ' prayer'][index];
  }
  return { id: payload.id, card: { title, body, kind, language, sound: payload.sound === true } };
}

module.exports = { appUrl, present };
