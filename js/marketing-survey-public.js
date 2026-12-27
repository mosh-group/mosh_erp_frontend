// The standalone page and the employee preview share only the customer-facing form.
// This script deliberately does not bootstrap the ERP or use the authenticated API client.
(() => {
  'use strict';

  const LIMIT = 3000;
  const number = n => n.toLocaleString('ar-EG', {useGrouping:false});
  // Match the public API: spaces and invisible formatting characters alone are not an answer.
  const valueOf = input => /[^\s\p{Z}\p{C}]/u.test(input.value) ? input.value.trim() : '';

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function button(text, className, action) {
    const node = el('button', className, text);
    node.type = 'button';
    node.addEventListener('click', action);
    return node;
  }

  function logo() {
    const mark = el('b', 'mosh-group-brand');
    mark.setAttribute('role', 'img');
    mark.setAttribute('aria-label', 'موش غروب');
    return mark;
  }

  function focus(node, block = 'start') {
    node.focus({preventScroll:true});
    node.scrollIntoView({block});
  }

  function notice(root, title, detail, retry) {
    const box = el('div', 'msv-notice');
    box.setAttribute('role', 'status');
    box.tabIndex = -1;
    box.append(logo(), el('h2', '', title), el('p', '', detail));
    if (retry) box.append(button('إعادة المحاولة', 'msv-gold', retry));
    root.replaceChildren(box);
    focus(box);
  }

  // Allow-list fields for both modes. Do not carry over notes or earlier answers from a profile.
  function sectionsOf(questions) {
    if (!Array.isArray(questions) || !questions.length || questions.length > 100) throw Error('Invalid survey');
    const sections = [];
    const ids = new Set();
    for (const {id, question, group, required} of questions) {
      if (typeof id !== 'string' || !id.trim() || ids.has(id) || typeof question !== 'string' || !question.trim()) {
        throw Error('Invalid question');
      }
      ids.add(id);
      const name = String(group || '').trim() || 'أسئلة التسويق';
      // A reordered question may return to an earlier group. Preserve the published sequence.
      if (sections.at(-1)?.[0] !== name) sections.push([name, []]);
      sections.at(-1)[1].push({id, question, required:required === true});
    }
    return sections;
  }

  function render(root, {customerName, questions}, submit) {
    const sections = sectionsOf(questions);
    const company = String(customerName || '').trim();
    let reviewing = false, sending = false;
    const fields = [], groups = [];
    const head = el('div', 'msv-welcome');
    const top = el('div', 'msv-row');
    top.append(logo());
    if (!submit) top.append(el('span', 'msv-tag', 'معاينة تجريبية'));
    const heading = el('h1', '', company ? 'أهلاً بفريق ' : 'أهلاً بكم');
    if (company) heading.append(el('bdi', '', company));
    const help = 'نودّ التعرّف على عملكم وما يهمّ جمهوركم لنخطّط لمحتوى يعبّر عنكم. تكفي إجابات قصيرة.';
    const optional = questions.some(q => !q.required) ? ' يمكنكم ترك الأسئلة الاختيارية التي لا تنطبق عليكم فارغة.' : '';
    head.append(top, heading, el('p', '', help+optional));

    const layout = el('div', 'msv-layout');
    const side = el('aside', 'msv-side');
    const meter = el('div', 'msv-meter');
    const status = el('span');
    const progress = el('progress');
    progress.max = questions.length;
    progress.setAttribute('aria-label', 'عدد الأسئلة المجابة');
    const summary = el('div', 'msv-row');
    summary.append(el('strong', '', 'تقدّمكم'), status);
    meter.append(summary, progress);
    const nav = el('nav');
    nav.setAttribute('aria-label', 'أقسام الاستبيان');
    const sectionsMenu = el('details', 'msv-sections');
    sectionsMenu.open = !matchMedia('(max-width: 720px)').matches;
    sectionsMenu.append(el('summary', '', 'أقسام الاستبيان'), nav);
    side.append(meter, sectionsMenu);

    const form = el('div', 'msv-form');
    const mode = el('h2', 'msv-mode', 'مراجعة الإجابات');
    mode.tabIndex = -1;
    mode.hidden = true;
    form.append(mode);
    const error = el('p', 'msv-error');
    error.setAttribute('role', 'alert');
    const actions = el('div', 'msv-actions');
    const actionRow = el('div', 'msv-row');
    const explanation = el('p');
    const edit = button('تعديل الإجابات', '', () => changeMode(false));
    edit.hidden = true;
    const sendLabel = submit ? 'إرسال الإجابات' : 'إرسال تجريبي';
    const next = button('مراجعة الإجابات', 'msv-gold msv-toggle', () => reviewing ? finish() : changeMode(true));
    actionRow.append(explanation, edit, next);
    actions.append(error, actionRow);

    function update() {
      let total = 0;
      for (const {entries, marker} of groups) {
        const count = entries.filter(field => valueOf(field.input)).length;
        marker.textContent = number(count)+' من '+number(entries.length);
        marker.classList.toggle('msv-done', count === entries.length);
        total += count;
      }
      progress.value = total;
      status.textContent = number(total)+' من '+number(fields.length);
      const first = fields[0];
      if (total && !first.required && first.input.hasAttribute('aria-invalid') && !valueOf(first.input)) {
        first.input.removeAttribute('aria-invalid');
        first.hint.textContent = '';
      }
    }

    for (const [name, entries] of sections) {
      const section = el('section', 'msv-block');
      const label = el('h2', '', name);
      label.tabIndex = -1;
      section.append(label);
      const marker = el('span');
      const link = button('', 'msv-jump', () => {
        if (matchMedia('(max-width: 720px)').matches) sectionsMenu.open = false;
        focus(label);
      });
      link.append(el('bdi', '', name), marker);
      nav.append(link);
      groups.push({entries,marker});
      for (const field of entries) {
        const index = fields.length + 1;
        const item = el('div', 'msv-field');
        const prompt = el('label');
        prompt.append(el('span', 'msv-number', number(index)), field.question.replaceAll('{اسم العميل}', () => company || 'منشأتكم'));
        if (field.required) prompt.append(el('span', 'msv-required', 'مطلوب'));
        const input = el('textarea');
        input.id = prompt.htmlFor = 'msv-answer-'+index;
        input.autocomplete = 'off';
        input.rows = 2;
        input.maxLength = LIMIT;
        input.required = field.required;
        input.placeholder = 'إجابتكم…';
        input.dir = 'auto';
        const hint = el('p', 'msv-hint');
        hint.id = 'msv-hint-'+index;
        input.setAttribute('aria-describedby',hint.id);
        input.addEventListener('input', () => {
          input.removeAttribute('aria-invalid');
          error.textContent = '';
          hint.textContent = input.value.length >= LIMIT-100 ? number(input.value.length)+' من '+number(LIMIT)+' حرف' : '';
          update();
        });
        const answer = el('p', 'msv-answer');
        answer.dir = 'auto';
        const revise = button('تعديل', 'msv-revise', () => changeMode(false, input));
        revise.setAttribute('aria-label', 'تعديل الإجابة '+number(index));
        revise.hidden = answer.hidden = true;
        item.append(prompt, input, hint, answer, revise);
        section.append(item);
        Object.assign(field, {input, answer, revise, hint});
        fields.push(field);
      }
      form.append(section);
    }
    form.append(actions);
    layout.append(side, form);
    root.replaceChildren(head, layout);
    setHint();
    update();

    function setHint() {
      explanation.textContent = !submit ? 'للتجربة فقط. لن تُرسل الإجابات.' : reviewing
        ? 'تأكدوا من إجاباتكم. بعد الإرسال لن يمكن تعديلها من هذا الرابط.'
        : 'يمكنكم مراجعة الإجابات قبل إرسالها. تحديث الصفحة يمسح ما كتبتم.';
    }

    function validate() {
      const missing = fields.find(f => f.required && !valueOf(f.input));
      const long = fields.find(f => f.input.value.length > LIMIT);
      const invalid = missing || long || (!progress.value && fields[0]);
      if (!invalid) return true;
      invalid.input.setAttribute('aria-invalid', 'true');
      invalid.hint.textContent = missing ? 'يرجى الإجابة عن هذا السؤال المطلوب.' :
        long ? 'يرجى اختصار الإجابة إلى ٣٠٠٠ حرف.' : 'يرجى الإجابة عن سؤال واحد على الأقل.';
      invalid.hint.setAttribute('role', 'alert');
      focus(invalid.input, 'center');
      return false;
    }

    function changeMode(review, target) {
      if (sending || (review && !validate())) return;
      reviewing = review;
      mode.hidden = edit.hidden = !review;
      next.textContent = review ? sendLabel : 'مراجعة الإجابات';
      error.textContent = '';
      setHint();
      for (const {input, answer, revise, hint} of fields) {
        input.hidden = hint.hidden = review;
        answer.hidden = revise.hidden = !review;
        const value = valueOf(input);
        answer.textContent = value || 'بدون إجابة';
        answer.classList.toggle('msv-empty', !value);
      }
      focus(target || (review ? mode : fields[0].input), target ? 'center' : 'start');
    }

    async function finish() {
      if (!reviewing || sending) return;
      if (!submit) {
        notice(root, 'انتهت المعاينة التجريبية', 'لم تُرسل أي إجابة.');
        return;
      }
      sending = true;
      error.textContent = '';
      next.textContent = 'جارٍ الإرسال…';
      next.disabled = edit.disabled = true;
      fields.forEach(f => {f.revise.disabled = true;});
      const answers = fields.map(f => ({id:f.id, answer:valueOf(f.input)})).filter(f => f.answer);
      try {
        await submit(answers);
        notice(root, 'شكراً لوقتكم', 'وصلت إجاباتكم إلى فريق التسويق في موش غروب.');
      } catch (failure) {
        if (failure.status === 410) return unavailable(root);
        sending = false;
        next.disabled = edit.disabled = false;
        fields.forEach(f => {f.revise.disabled = false;});
        next.textContent = 'إعادة الإرسال';
        error.textContent = failure.status === 429 ? 'يرجى الانتظار قليلاً قبل إعادة الإرسال.' :
          failure.status === 422 ? 'تعذّر قبول الإجابات. راجعوا الحقول المطلوبة ثم أعيدوا المحاولة.' :
          failure.status === 413 ? 'حجم الإجابات كبير. يرجى اختصار الإجابات الطويلة.' :
          'تعذّر تأكيد وصول الإجابات. تحققوا من الاتصال ثم أعيدوا المحاولة.';
        error.scrollIntoView({block:'center'});
      }
    }
  }

  function preview(survey) {
    const dialog = el('dialog', 'msv-preview');
    dialog.lang = 'ar';
    dialog.dir = 'rtl';
    dialog.setAttribute('aria-label', 'معاينة استبيان العميل');
    const close = button('إغلاق المعاينة', 'msv-close', () => dialog.close());
    const bar = el('div', 'msv-bar');
    bar.append(close);
    const root = el('div', 'msv-page');
    dialog.append(bar, root);
    render(root, survey);
    dialog.addEventListener('keydown', e => e.stopPropagation());
    dialog.addEventListener('close', () => dialog.remove(), {once:true});
    document.querySelector('dialog.msv-preview[open]')?.close();
    document.body.append(dialog);
    dialog.showModal();
    return dialog;
  }

  function unavailable(root) {
    notice(root, 'رابط الاستبيان غير متاح', 'قد يكون الرابط منتهياً أو سبق استخدامه. يرجى التواصل مع فريق التسويق عند الحاجة.');
  }

  async function publicPost(path, payload) {
    if (!window.API_BASE_URL) throw Error('Missing API configuration');
    const body = JSON.stringify(payload);
    if (new Blob([body]).size > 1024*1024) throw {status:413};
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 25000);
    try {
      const response = await fetch(window.API_BASE_URL.replace(/\/+$/, '')+'/public/marketing-survey'+path, {
        method:'POST', body, signal:controller.signal, credentials:'omit', cache:'no-store', redirect:'error',
        referrerPolicy:'no-referrer', headers:{Accept:'application/json', 'Content-Type':'application/json'}
      });
      if (!response.ok) throw {status:response.status};
      const result = await response.json();
      if (result.success !== true || !result.data) throw Error('Unexpected response');
      return result.data;
    } finally {
      clearTimeout(timeout);
    }
  }

  function start(root) {
    const token = location.hash.slice(1);
    history.replaceState(null, '', location.pathname);
    window.addEventListener('hashchange', () => location.reload(), {once:true});
    if (!/^[a-f0-9]{64}$/.test(token)) return unavailable(root);
    async function load() {
      notice(root, 'جارٍ فتح الاستبيان…', '');
      try {
        const data = await publicPost('', {token});
        render(root, data, async answers => {
          const result = await publicPost('/submit', {token, answers});
          if (result.submitted !== true) throw Error('Unconfirmed submission');
        });
      } catch (failure) {
        if (failure.status === 410) return unavailable(root);
        notice(root, 'تعذّر فتح الاستبيان', failure.status === 429 ?
          'يرجى الانتظار قليلاً ثم إعادة المحاولة.' : 'يرجى التحقق من اتصالكم بالإنترنت وإعادة المحاولة.', load);
      }
    }
    load();
  }

  window.MoshSurveyPublic = {preview};
  const root = document.getElementById('msv-public');
  if (root && document.body.classList.contains('msv-public')) start(root);
})();
