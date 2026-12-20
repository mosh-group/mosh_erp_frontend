(function () {
  'use strict';

  const translations = {
  "» بحساب دخول نشط واحد قبل تفعيل التسلسل.": "&quot; With one active entry account before the sequence is activated.",
  "أجهزة العمل": "Work devices",
  "أخرى": "Other",
  "أدخل بيانات الحساب الذي تريد استخدامه للمتابعة.": "Enter the credentials for the account you want to use.",
  "اربط «": "Tie up &quot;",
  "اسم المستخدم": "Username",
  "اطلاع": "View",
  "إعادة المحاولة": "Try again",
  "أعد المحاولة.": "Please try again.",
  "إغلاق": "Close",
  "الاطلاع": "Read Status",
  "البيان": "Description",
  "التفاصيل": "Details",
  "الحساب": "Account",
  "الحساب الحالي": "Current Account",
  "الحفظ": "Save",
  "الخدمات": "Services",
  "الدخول": "Clock-in",
  "الرد": "Reply",
  "السابق": "Previous",
  "السجل": "Audit Log",
  "السجل المرتبط غير موجود:": "Register not available:",
  "الشركة": "Company",
  "الطلب": "Request",
  "الطلبات": "Requests",
  "العملاء": "Customers",
  "العميل": "Customer",
  "العودة إلى تسجيل الدخول": "Back to sign in",
  "العودة لتسجيل الدخول": "Back to sign in",
  "القسم": "Department",
  "المتابعة": "Follow-up",
  "المدير": "Manager",
  "المستخدم": "User",
  "المهام": "Tasks",
  "المهمات": "Tasks",
  "المهمة": "Task",
  "المهمة الحالية": "Current Task",
  "الموارد البشرية": "Human Resources",
  "الموظف": "Employee",
  "النشاط": "Activity",
  "النظام": "System",
  "إلى": "To",
  "انتهت جلسة الدخول. أعد تسجيل الدخول.": "Your session has expired. Sign in again.",
  "انتهت مهلة الانتظار. يمكنك تسجيل الدخول الآن.": "The waiting period is over. You can sign in now.",
  "إنشاء المهمة": "Create Task",
  "أهلاً بك في موش غروب": "Welcome to MOSH Group",
  "بيانات الموظف": "Employee Details",
  "تأكيد": "Confirm",
  "تتم مراقبة مقرّ الشركة بالكاميرات بالصوت والصورة.": "Company premises are monitored by cameras with audio and video recording.",
  "تحديث": "Refresh",
  "تحميل": "Download",
  "تسجيل الدخول": "Sign in",
  "تسجيل الدخول إلى موش": "Sign in to MOSH",
  "تطبيق": "Apply",
  "تعديل": "Edit",
  "تعذر الاتصال. أعد المحاولة.": "Could not connect. Try again.",
  "تعذر تحميل تنسيق الواجهة.": "Could not load the interface styles.",
  "تغير حساب الدخول. أعد فتح نموذج المهمة.": "Re-open the mission module.",
  "تفاصيل": "Details",
  "تفاصيل المهمة": "Task Details",
  "تلقائي": "Automatic",
  "تم تجميد حسابك. تواصل مع الموارد البشرية.": "Your account is suspended. Contact Human Resources.",
  "تنبيه": "Alert",
  "جارٍ التحقق من الجلسة…": "Checking your session…",
  "جارٍ التحميل…": "Loading…",
  "جارٍ تسجيل الدخول…": "Signing in…",
  "جديد": "New",
  "تجاوزت حدّ الطلبات المسموح به.": "Too many requests.",
  "حالة العمل": "Work Status",
  "حدد المدير الأعلى للمدير:": "The Director-General has identified:",
  "حذف": "Delete",
  "حفظ": "Save",
  "حقول غير معروفة:": "Unknown fields:",
  "خدمة": "Employment",
  "دخول": "Sign in",
  "رد": "Reply",
  "سجّل الدخول أولاً.": "Sign in first.",
  "سجّل الدخول من جديد.": "Enter again.",
  "صورة": "Photo",
  "طلب": "Request",
  "عميل": "Customer",
  "فتح": "Open",
  "قائمة": "List",
  "قائمة الخدمات": "Services",
  "قائمة العملاء": "Customer List",
  "كل السجلات": "All Records",
  "كلمة المرور": "Password",
  "لا": "No",
  "مؤقت": "Temporary",
  "متابعة إلى النظام": "Continue to MOSH",
  "متاح": "Available",
  "محفوظ": "Saved",
  "مرتبط": "Linked",
  "مسموح": "Allowed",
  "مقرّ الشركة": "Company premises",
  "مكتمل": "Complete",
  "من": "From",
  "مهامي": "My Tasks",
  "مهم": "Important",
  "مهمة": "Task",
  "مورد": "Supplier",
  "موظف": "Employee",
  "نسخ": "Duplicate",
  "نشط": "Active",
  "نقل": "Transfer",
  "يخضع استخدام أجهزة الشركة للمراقبة.": "Use of company devices is monitored.",
  "يسعدنا وجودك معنا. قبل ما تبدأ، حابين نشاركك تنويه عن بيئة العمل.": "We're glad you're here. Please read this workplace notice before getting started.",
  "سجل العمل": "Work Log",
  "مستخدم": "Used",
  "تفعيل": "Enable",
  "إيقاف": "Disable",
  "التنبيه": "Alert",
  "استلام": "Acknowledge Receipt",
  "ملف": "File",
  "م": "No.",
  "تعذّر الاتصال. أعد المحاولة.": "Could not connect. Try again.",
  "الموظف المرتبط": "Linked Employee",
  "انتهت مهلة الاتصال؛ أعد المحاولة.": "The connection timed out. Please retry.",
  "انتهت مهلة انتظار رد الخادم. تعذر تأكيد الحفظ؛ تحقق من العملية قبل المحاولة مجدداً.": "The server response timed out. Check whether the operation finished before retrying.",
  "تعذر الاتصال بالخادم. تحقق من الاتصال ثم أعد المحاولة.": "Could not connect to the server. Check your connection and try again.",
  "لم يكتمل استلام رد الخادم. أعد المحاولة.": "The server response was incomplete. Please retry.",
  "انتهت صلاحية الجلسة. حدّث الصفحة وسجّل الدخول من جديد.": "Your session expired. Refresh the page and sign in again.",
  "البيانات": "Data",
  "بدون ربط": "No Warehouse Link",
  "الصفحة": "Page",
  "توقّف الحفظ لحماية بيانات الموظفين: اختفت سجلات من نسخة الواجهة. لم يُرسل أي حذف. حدّث البيانات أو استخدم إيقاف النشاط بدلاً من حذف الملف.": "Saving stopped because employee records were missing from the current page data. Refresh first. To make an employee inactive, update their employment status.",
  "تحقق من حفظ عملية لوحة عملي السابقة قبل الحفظ.": "Verify that the previous My Work action was saved before saving again.",
  "تحقق من حفظ عملية لوحة عملي السابقة أولاً.": "Verify the previous My Work action first.",
  "المهمة لم تعد متاحة لهذا الحساب.": "This task is no longer available to this account.",
  "إجراء المهمة غير صالح.": "The task action is invalid.",
  "تغيّر حساب الدخول أثناء الحفظ.": "The signed-in account changed while saving.",
  "تعذّر التحقق من نسخة المهمة الحالية.": "Could not verify the current task record.",
  "لم يؤكد الخادم حفظ المهمة. حدّثها للتحقق.": "The server could not confirm the save. Refresh the task to verify.",
  "تغيّر حساب الدخول أثناء حفظ العميل.": "The signed-in account changed while saving the customer.",
  "العميل حُفظ لكن الرد غير مكتمل؛ حدّث قائمة العملاء قبل إعادة المحاولة.": "The customer was saved but the response was incomplete. Refresh the customer list before retrying.",
  "تغيّر حساب الدخول أثناء إنشاء المهمة. افتح قائمة المهام بالحساب الصحيح.": "The account changed while creating the task. Open the task list from the correct account.",
  "رد إنشاء المهمة غير مكتمل. حدّث قائمة المهام قبل محاولة إنشائها مجدداً.": "The task creation response was incomplete. Refresh the task list before trying again.",
  "رد الحفظ غير مكتمل. تحقّق من العملية قبل المتابعة.": "The save response was incomplete. Verify the operation before continuing.",
  "الخادم لم يُرجع كل السجلات المؤكدة للعملية. يجب التحقق قبل أي تغيير جديد.": "The server response was missing some records for the operation. Verify the operation before making another change.",
  "نتيجة العملية السابقة غير مؤكدة. اضغط «التحقق من الحفظ» أولاً.": "The previous operation is unconfirmed. Choose Verify Save first.",
  "عملية غير صالحة.": "Invalid operation.",
  "مورد غير صالح للوحة العمل.": "Invalid My Work resource.",
  "السجل غير متاح. حدّث البيانات.": "The record is unavailable. Refresh the data.",
  "توجد تعديلات غير محفوظة على المهمة أو حالة العمل. احفظها أو ألغها أولاً.": "The task or work status has unsaved changes. Save or discard them first.",
  "سجل العمل موجود؛ حدّث البيانات.": "The work record already exists. Refresh the data.",
  "إجراء غير مسموح.": "This action is unavailable for your account.",
  "استجابة مهامي غير صالحة.": "The My Tasks response was invalid.",
  "تعذّر تخصيص أرقام المهام.": "Could not reserve task numbers.",
  "استجابة تفاصيل المهمة غير مكتملة.": "The task details response was incomplete.",
  "تغيّرت المهمة أو كانت استجابة التفاصيل ناقصة. حدّث البيانات قبل متابعة التنفيذ.": "The task changed or the response was incomplete. Refresh before continuing work.",
  "استجابة سجل التنبيهات غير صالحة.": "The alert history response was invalid.",
  "لا يمكن تأكيد الاطلاع بدون ربط الحساب بموظف صحيح.": "Link your account to a valid employee record before acknowledging alerts.",
  "حدّث سجل التنبيهات قبل تأكيد الاطلاع.": "Refresh the alert history before acknowledging.",
  "تغيّر الحساب أو الموظف المرتبط أثناء الحفظ؛ افتح السجل بالحساب الحالي.": "The account or linked employee changed while saving. Open the history from the current account.",
  "لم يؤكد الخادم تسجيل الاطلاع. حدّث السجل وتحقق قبل إعادة المحاولة.": "The server could not confirm your acknowledgment. Refresh the history before trying again.",
  "تغيّر حساب الدخول؛ حدّث البيانات.": "The signed-in account changed. Refresh the data.",
  "ملفات أقسام الواجهة غير مكتملة.": "Some department interface files are missing.",
  "تأخر تحميل ملف من ملفات القسم.": "Loading a department asset timed out.",
  "تعذر تحميل ملف من ملفات القسم.": "Could not load a department asset.",
  "تعذر تحميل محتوى القسم.": "Could not load the department content.",
  "محتوى القسم غير صالح.": "The department content is invalid.",
  "تأخر تحميل تنسيق الواجهة.": "Loading the interface styles is taking longer than expected.",
  "تعذّر تأكيد الاطلاع. أعد المحاولة.": "Could not confirm acknowledgement. Try again.",
  "تعذر تحميل قائمة ملفات التطبيق.": "Could not load the list of application files.",
  "قائمة ملفات التطبيق غير مكتملة.": "The list of application files is incomplete.",
  "تأخر تحميل أحد ملفات الواجهة. اضغط إعادة المحاولة.": "An interface file is taking longer to load. Select Retry.",
  "لم يكتمل تحميل واجهة التطبيق.": "The application interface did not finish loading.",
  "احفظ تعديلاتك قبل تحديث الصفحة.": "Save your changes before refreshing the page.",
  "تعذر تحميل الاتصال بالتطبيق.": "Could not establish a connection to the application.",
  "قسم": "Department",
  "التطبيق": "Applied To",
  "تسلسل": "No.",
  "الخدمة": "Service",
  "نافذ": "In effect",
  "تسجيل الاطلاع": "Mark as Read",
  "تعذر تحميل القسم. حاول فتحه مرة أخرى.": "Could not load this department. Try opening it again.",
  "تأخر تحميل قائمة ملفات التطبيق. أعد المحاولة.": "Loading the list of application files timed out. Try again.",
  "تم التحقق بنجاح. جارٍ تجهيز واجهة العمل لك…": "Verification succeeded. Loading workspace…",
  "جارٍ تحميل أحدث البيانات… الاتصال يستغرق وقتاً أطول.": "Loading the latest data… The connection is taking longer than expected.",
  "تأخر تحميل بيانات مساحة العمل. اضغط إعادة المحاولة.": "Workspace data is taking longer to load. Select Retry.",
  "تأخر تحميل ملفات التطبيق.": "The application files are taking longer to load.",
  "تعذر تحميل ملف من ملفات الواجهة.": "Could not load an interface file.",
  "إنشاء": "Created",
  "الملف": "Profile",
  "متابعة": "Continue",
  "غير معروف": "Unknown",
  "مكتملة": "Completed"
};
  const storageKey = 'mosh.interfaceLanguage';
  const labelSelector = '[data-mosh-language-label]';
  const attributeMarker = 'data-mosh-language-attributes';
  const attributeSelector = '[' + attributeMarker + ']';
  const attributeNames = ['placeholder', 'aria-label', 'title', 'alt', 'aria-description'];
  const skipped = 'script,style,noscript,svg,textarea,select,[contenteditable],template';
  const root = document.documentElement;
  const normalize = value => String(value ?? '').trim().replace(/\s+/g, ' ');
  // Entry captions are available immediately. Load the complete, versioned
  // dictionary before workspace modules need translations for other sections.
  let workspaceTranslations;
  function loadWorkspaceTranslations() {
    if (!workspaceTranslations) {
      workspaceTranslations = (async () => {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 20000);
        try {
          const response = await fetch('js/mosh-language-dictionary.txt?v=d31ac4fb4745', {
            cache: 'force-cache', signal: controller.signal
          });
          if (!response.ok) throw new Error('Dictionary response failed');
          const dictionary = await response.json();
          if (!dictionary || Array.isArray(dictionary) || typeof dictionary !== 'object' ||
              !Object.values(dictionary).every(value => typeof value === 'string') ||
              !Object.entries(translations).every(([key, value]) => Object.hasOwn(dictionary, key) && dictionary[key] === value)) {
            throw new Error('Invalid workspace dictionary');
          }
          Object.assign(translations, dictionary);
          prepareStatic(document.body);
        } catch (error) {
          const timedOut = error.name === 'AbortError';
          throw Object.assign(new Error(timedOut
            ? 'تأخر تحميل ترجمة واجهة العمل. أعد المحاولة.'
            : 'تعذر تحميل ترجمة واجهة العمل. أعد المحاولة.'), {
            interfaceEnglish: timedOut
              ? 'Workspace translations took too long to load. Try again.'
              : 'Could not load workspace translations. Try again.'
          });
        } finally {
          clearTimeout(timeout);
        }
      })().catch(error => { workspaceTranslations = null; throw error; });
    }
    return workspaceTranslations;
  }
  function lookup(value) {
    const key = normalize(value);
    if (Object.hasOwn(translations,key)) return translations[key];
    const alternateEllipsis = key.endsWith('…') ? key.slice(0,-1)+'...' :
      key.endsWith('...') ? key.slice(0,-3)+'…' : '';
    if (alternateEllipsis && Object.hasOwn(translations,alternateEllipsis)) return translations[alternateEllipsis];
    const counter=key.match(/^(.+?) (\([0-9٠-٩۰-۹]+\))$/);
    return counter&&Object.hasOwn(translations,counter[1])?translations[counter[1]]+' '+counter[2]:'';
  }
  const uiField = Symbol('system interface caption');
  function uiCaption(source, english = lookup(source)) {
    return english ? { [uiField]: true, source, english } : source;
  }
  function uiTemplate(parts, englishTemplate, values) {
    const strings = values.map(value => String(sourceUi(value)));
    const source = parts.map((part, index) => part + (strings[index] ?? '')).join('');
    const english = englishTemplate.replace(/\[MOSH(\d+)\]/gi, (_,index) => index < values.length ? String(values[index]?.[uiField] ? values[index].english : values[index]) : '');
    return uiCaption(source, english);
  }
  function sourceUi(value) {
    return value?.[uiField] ? value.source : value;
  }
  function uiHtml(value) {
    return value?.[uiField] ? markup(value.source, value.english) : value;
  }
  function captionAttributes(name, value, original) {
    return value?.[uiField] ? translatedAttributes(name, value.source, original, value.english) : '';
  }
  function uiPlain(value) {
    return value?.[uiField] ? (language === 'en' ? value.english : value.source) : value;
  }
  function writeUiText(element, value, property = 'textContent') {
    if (!element) return;
    if (value?.[uiField]) setText(element, value.source, value.english);
    else element[property] = value;
  }
  function writeUiAttribute(element, attribute, value) {
    if (value?.[uiField]) setAttribute(element, attribute, value.source, value.english);
    else element.setAttribute(attribute,value);
  }
  function markUiOption(option, english) {
    const source = option.getAttribute('label');
    option.setAttribute(attributeMarker, JSON.stringify({label:[source, english]}));
    applyAttributes(option);
    return option;
  }

  const buttonIds = ['moshEntryLanguageSwitch', 'moshLanguageSwitch'];
  let language = 'ar';

  function label(source, english) {
    source = String(source ?? '');
    english ??= lookup(source);
    if (!english) return document.createTextNode(source);
    // Legacy navigation and permission checks depend on the source textContent.
    // The translated label is rendered separately, with the same underlying DOM text.
    const host = document.createElement('span');
    host.setAttribute('data-mosh-language-label', english);
    const original = document.createElement('span');
    original.setAttribute('data-mosh-arabic-source', '');
    original.textContent = source;
    host.append(original);
    return host;
  }

  function markup(source, translated) {
    translated ??= lookup(source);
    return translated ? label(source, translated).outerHTML : null;
  }

  function translatedAttributes(name, source, original = source, translated) {
    translated ??= lookup(source);
    if (!translated) return '';
    const el = document.createElement('span');
    el.setAttribute(attributeMarker, JSON.stringify({[name]: [original, translated]}));
    return el.outerHTML.slice(5, -8);
  }

  function optionMarkup(source) {
    const option = document.createElement('option');
    option.textContent = source;
    const translated = lookup(source);
    if (translated) {
      option.setAttribute(attributeMarker, JSON.stringify({label: [null, translated]}));
    }
    return option.outerHTML;
  }

  function setText(element, source, translated) {
    if (!element) return;
    const value = String(source ?? '');
    const translation = translated ?? lookup(value);
    const existing = element.firstChild;
    if (element.childNodes.length === 1 && element.textContent === value &&
        ((translation && existing.getAttribute?.('data-mosh-language-label') === translation) ||
        (!translation && existing.nodeType === Node.TEXT_NODE))) return;
    element.replaceChildren(label(value, translation));
  }

  function english(source) {
    return language === 'en' ? lookup(source) || source : source;
  }

  function errorTranslation(source) {
    const text = String(source ?? '');
    const messages = [
      ['حقول غير معروفة: ', 'Unknown fields: '],
      ['السجل المرتبط غير موجود: ', 'Related record not found: '],
      ['حدد المدير الأعلى للمدير: ', 'Choose a supervisor for this manager: ']
    ];
    const match = messages.find(([prefix]) => text.startsWith(prefix));
    if (match) return match[1] + text.slice(match[0].length);

    const accountPrefix = 'اربط «';
    const accountSuffix = '» بحساب دخول نشط واحد قبل تفعيل التسلسل.';
    if (text.startsWith(accountPrefix) && text.endsWith(accountSuffix)) {
      const employee = text.slice(accountPrefix.length, -accountSuffix.length);
      return 'Link “' + employee + '” to exactly one active login account before enabling the approval hierarchy.';
    }
    return lookup(text);
  }

  function englishError(source) {
    return language === 'en' ? errorTranslation(source) || source : source;
  }

  function applyAttributes(element) {
    let pairs;
    try { pairs = JSON.parse(element.getAttribute(attributeMarker)); }
    catch { return; }
    for (const [attribute, [original, translation]] of Object.entries(pairs)) {
      const current = element.getAttribute(attribute);
      // If another renderer changed the meaning of this attribute, it owns it.
      if (current !== original && current !== translation) continue;
      const value = language === 'en' ? translation : original;
      if (value === null) element.removeAttribute(attribute);
      else if (current !== value) element.setAttribute(attribute, value);
    }
  }

  function setAttribute(element, attribute, source, translated) {
    if (!element) return;
    const original = String(source ?? "");
    const translation = translated ?? (lookup(original) || original);
    const pairs = JSON.parse(element.getAttribute(attributeMarker) || "{}");
    if (translation !== original) {
      if (pairs[attribute]?.[0] !== original || pairs[attribute]?.[1] !== translation) {
        pairs[attribute] = [original, translation];
        element.setAttribute(attributeMarker, JSON.stringify(pairs));
      }
    } else if (Object.hasOwn(pairs, attribute)) {
      delete pairs[attribute];
      if (Object.keys(pairs).length) element.setAttribute(attributeMarker, JSON.stringify(pairs));
      else element.removeAttribute(attributeMarker);
    }
    const value = language === "en" ? translation : original;
    if (element.getAttribute(attribute) !== value) element.setAttribute(attribute, value);
  }
  const translation = source => lookup(source) || source;
  function applyControls(container) {
    if (container.matches?.(attributeSelector)) applyAttributes(container);
    container.querySelectorAll?.(attributeSelector).forEach(applyAttributes);
  }

  function prepareStatic(container) {
    // This is used on the original shell and freshly fetched section templates
    // before any employee, task, chat, or other record has been rendered.
    const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
    const replacements = [];
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (lookup(node.data) && !node.parentElement?.closest(skipped + ',' + labelSelector)) {
        replacements.push(node);
      }
    }
    for (const node of replacements) node.replaceWith(label(node.data));

    container.querySelectorAll('option,[placeholder],[aria-label],[title],[alt],[aria-description]').forEach(element => {
      if (element.closest('svg,[contenteditable]') || element.hasAttribute(attributeMarker)) return;
      const pairs = {};
      for (const attribute of attributeNames) {
        const source = element.getAttribute(attribute);
        const translated = lookup(source);
        if (translated) pairs[attribute] = [source, translated];
      }
      if (element.tagName === 'OPTION') {
        const nativeLabel = element.getAttribute('label');
        const translated = lookup(nativeLabel ?? element.text);
        // The native option label is separate from its submitted value.
        if (translated) pairs.label = [nativeLabel, translated];
      }
      if (Object.keys(pairs).length) {
        element.setAttribute(attributeMarker, JSON.stringify(pairs));
        applyAttributes(element);
      }
    });
  }

  function printableHtml(html) {
    if (language !== 'en') return html;
    const print = new DOMParser().parseFromString(html,'text/html');
    print.documentElement.lang = 'en';
    applyControls(print);
    for (const caption of print.querySelectorAll(labelSelector)) {
      caption.replaceWith(print.createTextNode(caption.getAttribute('data-mosh-language-label')));
    }
    return '<!doctype html>' + print.documentElement.outerHTML;
  }

  function syncButtons() {
    for (const id of buttonIds) {
      const button = document.getElementById(id);
      if (!button) continue;
      const englishActive = language === 'en';
      const target = englishActive ? 'Arabic' : 'English';
      button.textContent = target;
      button.title = englishActive ? 'Switch interface to Arabic' : 'Switch interface to English';
      button.setAttribute('aria-label', button.title);
      button.setAttribute('lang', 'en');
    }
  }

  function setLanguage(next, persist = false) {
    if (next !== 'ar' && next !== 'en') return;
    language = next;
    root.lang = next;
    syncButtons();
    applyControls(document.body);
    document.dispatchEvent(new CustomEvent('mosh:interface-language', { detail: { language } }));
    if (persist) {
      try { localStorage.setItem(storageKey, language); } catch { /* Use this tab's preference. */ }
    }
  }

  let preferred = 'ar';
  try { preferred = localStorage.getItem(storageKey) === 'en' ? 'en' : 'ar'; } catch {}
  language = preferred;
  root.lang = preferred;
  prepareStatic(document.body);
  syncButtons();

  for (const id of buttonIds) {
    document.getElementById(id)?.addEventListener('click', () => {
      setLanguage(language === 'ar' ? 'en' : 'ar', true);
    });
  }
  window.addEventListener('storage', event => {
    if (event.key === storageKey) setLanguage(event.newValue === 'en' ? 'en' : 'ar');
  });

  new MutationObserver(mutations => {
    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        if (node.nodeType === Node.ELEMENT_NODE) applyControls(node);
      }
    }
  }).observe(document.body, {subtree: true, childList: true});

  window.MoshLanguage = Object.freeze({
    loadWorkspaceTranslations,
    prepareStatic, printableHtml, label, setText, setAttribute, markup, optionMarkup, english, translation, errorTranslation, englishError,
    uiCaption, uiTemplate, uiHtml, uiPlain, captionAttributes, sourceUi, writeUiText, writeUiAttribute, markUiOption,
    translatedAttributes,
    locale: source => language === 'en' ? 'en-GB' : source,
    sourceText: element => element.querySelector(labelSelector)
      ? element.textContent
      : (element.innerText || element.textContent)
  });
  // Preserve eager dictionary loading on wider screens. Startup awaits it too.
  if (!window.matchMedia('(max-width:767px)').matches) {
    void loadWorkspaceTranslations().catch(() => {});
  }
})();
