// Per-document options. The parent owns the working copy, permissions and PDF preview.
(() => {
  'use strict';

  function mount(host, {kind, options, onChange, splitPayment, privateCustomer = false}) {
    const t = (ar, en) => document.documentElement.lang === 'en' ? en : ar;
    const quote = kind === 'quote';
    const notify = () => onChange(options);
    const original = new Map(options.terms.map(term => [term, {...term}]));
    // Switching between suggested wording and a hand-written clause must be reversible.
    const custom = new WeakMap();
    const presets = {
      payment: [
        ['half', t('دفعتان عند التوقيع والتسليم', 'Half at signing, half on delivery'),
          'يسدّد العميل 50% من القيمة عند توقيع العقد و50% عند التسليم النهائي.'],
        ...(quote ? [['approve', t('دفعتان عند الاعتماد والتسليم', 'Half on approval, half on delivery'),
          'يسدّد العميل 50% من القيمة عند اعتماد العرض و50% عند التسليم النهائي.']] : []),
        ['sign', quote ? t('دفعة واحدة عند الاعتماد', 'Full payment on approval') : t('دفعة واحدة عند التوقيع', 'Full payment at signing'),
          quote ? 'يسدّد العميل كامل قيمة العرض عند اعتماده.' : 'يسدّد العميل كامل قيمة العقد عند التوقيع.'],
        ['end', t('دفعة واحدة عند التسليم', 'Full payment on delivery'),
          'يسدّد العميل كامل القيمة عند التسليم النهائي.']
      ],
      revisions: [
        ['one', t('جولة واحدة', 'One round'), 'يشمل السعر جولة تعديل واحدة لكل عمل.'],
        ['two', t('جولتان', 'Two rounds'), 'يشمل السعر جولتي تعديل لكل عمل.']
      ]
    };

    function element(parent, tag, text, cls) {
      const el = document.createElement(tag);
      if (cls) el.className = cls;
      if (text != null) el.textContent = text;
      parent.append(el);
      return el;
    }
    function button(parent, text, click, cls) {
      const el = element(parent, 'button', text, cls);
      el.type = 'button';
      el.onclick = click;
      return el;
    }
    function field(parent, obj, key, label, {type = 'text', id = key, rows, after, compact} = {}) {
      const wrap = element(parent, 'label', compact ? null : label, 'sd-field');
      const input = element(wrap, rows ? 'textarea' : 'input');
      input.dataset.sd = id;
      input.setAttribute('aria-label', label);
      if (rows) input.rows = rows;
      else input.type = type;
      input.dir = type === 'text' ? 'auto' : 'ltr';
      input.autocomplete = 'off';
      input.maxLength = rows ? 12000 : 500;
      input.value = obj[key] || '';
      input.addEventListener('input', () => {
        obj[key] = input.value;
        after?.(input.value);
        notify();
      });
      return input;
    }
    function toggle(parent, obj, key, label, id = key, after) {
      const wrap = element(parent, 'label', null, 'sd-toggle');
      const box = element(wrap, 'input');
      box.type = 'checkbox';
      box.dataset.sd = id;
      box.checked = !!obj[key];
      const text = element(wrap, 'span', label);
      box.addEventListener('change', () => {
        obj[key] = box.checked;
        after?.(box.checked);
        notify();
      });
      return text;
    }
    // Hidden values remain available when re-enabled.
    function optional(parent, obj, key, title, id = key) {
      const group = element(parent, 'div', null, 'sd-optional');
      toggle(group, obj, key, title, id, checked => area.hidden = !checked);
      const area = element(group, 'div');
      area.hidden = !obj[key];
      return area;
    }
    function visibleField(parent, key, label, type = 'text') {
      const group = optional(parent, options.visible, key, label, 'visible.' + key);
      field(group, options, key, label, {type, compact: true});
      group.className = 'sd-inline';
    }
    function documentFields(parent) {
      field(parent, options, 'project', t('اسم المشروع', 'Project'));
      if (quote) {
        visibleField(parent, 'expires', t('صالح حتى', 'Valid until'), 'date');
        visibleField(parent, 'start', t('بدء التنفيذ', 'Work starts'), 'date');
        toggle(parent, options.visible, 'end', t('موعد التسليم من العرض', 'Delivery date from quote'), 'visible.end');
      } else {
        visibleField(parent, 'quoteRef', t('رقم عرض السعر المعتمد', 'Approved quote number'));
      }
      const intro = optional(parent, options, 'showIntro', t('مقدّمة خاصة بالعميل', 'Personalized introduction'));
      field(intro, options, 'intro', t('نص المقدّمة', 'Introduction'), {rows: 4});
      toggle(parent, options, 'showDescription', t('إظهار تفاصيل كل خدمة', 'Show each service description'));
      element(parent, 'p', t('عدّل الخدمات والأسعار من النموذج الأساسي.', 'Edit services and prices on the main form.'), 'sd-hint');
    }
    function clientFields(parent) {
      if (privateCustomer) {
        element(parent, 'p', t('بيانات هذا العميل محمية ولا يمكن تعديلها هنا.', 'This customer’s details are private and cannot be edited here.'), 'sd-hint');
      } else {
        field(parent, options, 'client', t('اسم العميل في المستند', 'Client name on document'));
        visibleField(parent, 'address', t('العنوان', 'Address'));
        visibleField(parent, 'reg', t('السجل التجاري', 'Commercial registration'));
        visibleField(parent, 'tax', t('الرقم الضريبي', 'Tax number'));
      }
      const contacts = optional(parent, options, 'showContacts', t('إظهار معلومات التواصل', 'Show contact details'));
      if (!privateCustomer) {
        visibleField(contacts, 'contact', t('مسؤول التواصل لدى العميل', 'Client contact'));
        visibleField(contacts, 'job', t('الصفة الوظيفية', 'Position'));
        visibleField(contacts, 'phone', t('الهاتف', 'Phone'), 'tel');
        visibleField(contacts, 'email', t('البريد الإلكتروني', 'Email'), 'email');
      }
      visibleField(contacts, 'studioContact', t('مسؤول المتابعة من موش', 'MOSH contact'));
      if (!quote) element(parent, 'p', t('أسماء المفوّضين بالتوقيع تُحدّد في العقد.', 'Set the authorized signatories on the contract form.'), 'sd-hint');
    }
    function wording(parent, item, prefix) {
      const choices = Object.hasOwn(presets, item.key) ? presets[item.key] : [];
      let select;
      if (choices.length) {
        const wrap = element(parent, 'label', t('صيغة البند', 'Wording'), 'sd-field');
        select = element(wrap, 'select');
        select.dataset.sd = prefix + 'preset';
        element(select, 'option', t('صياغة خاصة', 'Custom wording')).value = 'custom';
        for (const [value, label] of choices) element(select, 'option', label).value = value;
        select.value = item.preset || choices.find(choice => choice[2] === item.body)?.[0] || 'custom';
        if (select.value === 'custom') custom.set(item, item.body);
        select.addEventListener('change', () => {
          const preset = choices.find(choice => choice[0] === select.value);
          item.body = preset ? preset[2] : custom.get(item) ?? item.body;
          delete item.preset;
          if (item.key==='payment' && splitPayment && ['half','approve'].includes(select.value)) {
            item.preset=select.value;
            item.body=splitPayment(item.preset);
          }
          body.value = item.body;
          notify();
        });
      }
      const body = field(parent, item, 'body', t('نص البند', 'Clause text'), {
        id: prefix + 'body', rows: 4,
        after(value) {
          if (select) {
            delete item.preset;
            custom.set(item, value);
            select.value = 'custom';
          }
        }
      });
    }
    function list(parent, terms) {
      const key = terms ? 'terms' : 'stages';
      const rows = options[key], max = terms ? 50 : 30;
      const title = terms ? t('عنوان البند', 'Clause title') : t('اسم المرحلة', 'Stage name');
      const hint = terms
        ? t('أزل علامة الصح لإخفاء البند مع الاحتفاظ بنصّه.', 'Uncheck a clause to hide it without losing its text.')
        : t('أضف ما سيتسلّمه العميل في كل مرحلة وموعد التسليم.', 'List the deliverables and date for each stage.');
      element(parent, 'p', hint, 'sd-hint');
      const container = element(parent, 'div');
      function itemEditor(row, item, index) {
        row.replaceChildren();
        const prefix = key + '.' + index + '.';
        const name = terms ? t('بند جديد', 'New clause') : t('مرحلة جديدة', 'New stage');
        const caption = toggle(row, item, 'enabled', item.title || name, prefix + 'enabled', checked => fields.hidden = !checked);
        const fields = element(row, 'div');
        fields.hidden = !item.enabled;
        const first = field(fields, item, 'title', title, {
          id: prefix + 'title', after: value => caption.textContent = value || name
        });
        if (terms) {
          wording(fields, item, prefix);
          if (item.key==='payment') element(fields,'p',t('تتحدّث مبالغ الدفعتين مع الإجمالي. عند تعديل النص يدويّاً تبقى صياغتك كما كتبتها.','Split payments track the total. Editing the wording freezes your text.'),'sd-hint');
        } else {
          field(fields, item, 'date', t('موعد التسليم', 'Delivery date'), {id: prefix + 'date', type:'date'});
          field(fields, item, 'body', t('ما يتسلّمه العميل', 'Deliverables'), {id: prefix + 'body', rows: 3});
        }
        if (terms && item.key !== 'custom') {
          button(fields, t('استعادة النص السابق', 'Restore previous wording'), () => {
            const old = original.get(item);
            item.title = old.title;
            item.body = old.body;
            if (old.preset) item.preset=old.preset;
            else delete item.preset;
            custom.delete(item);
            itemEditor(row, item, index);
            notify();
          }, 'sd-restore').dataset.sd = prefix + 'restore';
        } else {
          button(row, terms ? t('حذف البند', 'Remove clause') : t('حذف المرحلة', 'Remove stage'), () => {
            rows.splice(index, 1);
            container.replaceChildren();
            rows.forEach(appendRow);
            add.disabled = false;
            notify();
          }, 'sd-remove').dataset.sd = prefix + 'remove';
        }
        return first;
      }
      function appendRow(item, index) {
        const row = element(container, 'section', null, 'sd-item');
        return itemEditor(row, item, index);
      }
      rows.forEach(appendRow);
      const add = button(parent, terms ? t('＋ إضافة بند', '＋ Add clause') : t('＋ إضافة مرحلة', '＋ Add stage'), () => {
        if (rows.length >= max) return;
        const item = {title:'', body:'', enabled:true, ...(terms ? {key:'custom'} : {date:''})};
        rows.push(item);
        add.disabled = rows.length >= max;
        appendRow(item, rows.length - 1).focus();
        notify();
      }, 'sd-add');
      add.dataset.sd = terms ? 'addTerm' : 'addStage';
      add.disabled = rows.length >= max;
    }

    host.replaceChildren();
    const root = element(host, 'div', null, 'sd-options');
    const nav = element(root, 'div', null, 'sd-tabs');
    nav.setAttribute('role', 'group');
    nav.setAttribute('aria-label', t('خيارات المستند', 'Document options'));
    const panels = [];
    function show(key) {
      for (const {id, tab, panel} of panels) {
        tab.setAttribute('aria-pressed', String(id === key));
        panel.hidden = id !== key;
      }
      host.scrollTop = 0;
    }
    function section(id, title, build) {
      const tab = button(nav, title, () => show(id));
      tab.dataset.sdTab = id;
      const panel = element(root, 'div', null, 'sd-section');
      panel.setAttribute('role', 'group');
      panel.setAttribute('aria-label', title);
      panels.push({id, tab, panel});
      build(panel);
    }
    section('document', quote ? t('العرض', 'Quote') : t('العقد', 'Contract'), documentFields);
    section('client', t('العميل', 'Client'), clientFields);
    section('terms', t('البنود', 'Terms'), p => list(p, true));
    section('stages', t('التسليم', 'Delivery'), p => list(p, false));
    show(quote ? 'document' : 'terms');
  }

  window.MoshSalesDocumentUI = Object.freeze({mount});
})();
