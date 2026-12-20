// Package deliverables use the regular task editor, assignment and hand-off workflow.
(() => {
  'use strict';
  const field = id => document.getElementById(id);
  const owner = () => String(window.MoshApi?.user?.id ?? '');
  const permissions = () => window.MoshApi?.user?.customerPackagePermissions;
  const canView = () => !!owner() && permissions()?.view === true;
  const canLink = () => canView() && permissions()?.link === true;
  const kinds = {post: ['منشور', 'Post'], reel: ['ريل', 'Reel'], story: ['ستوري', 'Story']};
  const text = (ar, en) => window.MoshLanguage?.uiPlain(window.MoshLanguage.uiCaption(ar, en)) ?? ar;
  let draft = null;

  function isCurrent(snapshot) {
    return !!snapshot && draft === snapshot && snapshot.owner === owner() && canLink();
  }

  function clear() {
    if (!draft) return;
    draft = null;
    const context = field('customerPackageContext');
    context.hidden = true;
    context.replaceChildren();
    const customer = field('standaloneTaskCustomer');
    customer.replaceChildren();
    customer.disabled = false;
    field('standaloneTaskTitle').value = '';
  }

  function start(pkg, kind) {
    if (!canLink() || !Object.hasOwn(kinds, kind) ||
        !pkg?.id || !pkg.customerId || !pkg.customer || !pkg.name ||
        !field('customerPackageContext') || standaloneSaveBusy ||
        field('standaloneTaskModal')?.classList.contains('show')) return false;
    const number = Number(pkg.counts?.[kind]?.created ?? 0) + 1;
    if (!(number > 0 && number <= pkg.targets?.[kind])) return false;

    openStandaloneTaskModal();
    draft = Object.freeze({
      owner: owner(), customerPackageId: pkg.id, packageItemType: kind,
      customer: Object.freeze({id: String(pkg.customerId), name: pkg.customer}),
    });
    const customer = field('standaloneTaskCustomer');
    customer.replaceChildren(new Option(pkg.customer, pkg.customer, true, true));
    customer.disabled = true;
    const mode = field('customerPackageMode');
    if (mode) mode.hidden = true;
    const [ar, en] = kinds[kind];
    const label = text(ar + ' رقم ' + number, en + ' #' + number);
    field('standaloneTaskTitle').value = (label + ' — ' + pkg.name).slice(0, 500);
    const context = field('customerPackageContext');
    const name = document.createElement('strong');
    name.textContent = [pkg.number, pkg.name].filter(Boolean).join(' · ');
    name.setAttribute('data-mosh-record', '');
    const item = document.createElement('span');
    item.textContent = label;
    context.replaceChildren(name, item);
    context.hidden = false;

    const department = field('standaloneTaskDepartment');
    const options = Array.from(department.options);
    const target = ['السوشال ميديا', 'التسويق'].find(name => options.some(option => option.value === name));
    if (target) {
      department.value = target;
      refreshStandaloneAssignmentUI();
    }
    return true;
  }

  function taskLink(task) {
    const account = owner();
    const id = task.customerPackageId;
    if (!id || !canView() || !Object.hasOwn(kinds, task.packageItemType)) return null;
    const [ar, en] = kinds[task.packageItemType];
    const button = document.createElement('button');
    button.className = 'btn r35-ui-navigation customer-package-link';
    button.type = 'button';
    if (window.MoshLanguage) window.MoshLanguage.setText(button, 'عرض الباقة · ' + ar, 'View package · ' + en);
    else button.textContent = 'عرض الباقة · ' + ar;
    button.addEventListener('click', () => {
      if (account === owner() && canView()) window.MoshCustomerPackages?.show(id);
    });
    return button;
  }

  function discard() {
    if (!draft) return;
    if (!standaloneSaveBusy) cancelStandaloneTask();
    else {
      clear();
      field('standaloneTaskModal').classList.remove('show');
    }
  }
  document.addEventListener('mosh:session-expired', discard);
  document.addEventListener('mosh:logout-complete', discard);
  document.addEventListener('mosh:permissions-applied', () => {
    if (draft && !isCurrent(draft)) discard();
  });
  window.MoshCustomerPackageTasks = {start, clear, isCurrent, taskLink, get draft() { return draft; }};
})();
