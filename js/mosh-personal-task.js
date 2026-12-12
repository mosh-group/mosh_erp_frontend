(function () {
  'use strict';

  const account = () => window.MoshApi?.user;
  const caption = (ar, en) => window.MoshLanguage?.uiCaption(ar, en) ?? ar;
  const isPersonal = task => task?.origin === 'personal-task';
  const isPublishing = task => isPersonal(task) && task.personalTaskKind === 'publishing';
  const linked = user => !!(user?.employeeId && user.active !== false && !user.mustChange);

  function canUse(permission) {
    const user = account();
    return linked(user) && (typeof user[permission] === 'boolean'
      ? user[permission] : window.MoshAuth37?.can?.(permission, user) === true);
  }

  const available = () => canUse('personalTaskCreate');
  const completedAvailable = () => canUse('personalTaskCompleted');
  const publishingAvailable = () => available() && account().canPublishPersonalTask === true;

  function owns(task) {
    const user = account();
    return linked(user) && isPersonal(task)
      && String(task.creatorId ?? '') === String(user.id)
      && String(task.assigneeId ?? '') === String(user.employeeId);
  }

  function open() {
    const ui = window.Mosh34;
    if (!available() || !ui) return false;
    if (document.getElementById('moshPersonalTask')?.open) return true;

    const taskKind = publishingAvailable() ? ui.select(caption('نوع المهمة', 'Task Type'), 'personalTaskKind', [
      ['', caption('مهمة عامة', 'General Task')],
      ['publishing', caption('مهمة نشر — تُنجز عند التسليم', 'Publishing Task — Completes on Submission')],
    ]) : '';
    ui.form(
      'moshPersonalTask',
      caption('مهمة لنفسي', 'Task for Myself'),
      ui.field(caption('عنوان المهمة', 'Task Title'), 'title', '', 'text', 'required maxlength="200"')
        + taskKind + ui.area(caption('تفاصيل المهمة (اختياري)', 'Task Details (Optional)'), 'description', '', 'maxlength="5000"'),
      async (fields, _form, pending, session) => {
        if (!available()) throw new Error(caption('صلاحية إنشاء مهمة لنفسي غير مفعّلة.', 'The permission to create a task for yourself is disabled.'));
        const title = String(fields.get('title') ?? '').trim();
        if (!title) throw new Error(caption('اكتب عنوان المهمة.', 'Enter a task title.'));
        const description = String(fields.get('description') ?? '').trim();
        const body = {title, description};
        if (fields.get('personalTaskKind') === 'publishing') {
          if (!publishingAvailable()) throw new Error(caption('خيار مهمة النشر غير متاح لهذا الحساب.', 'Publishing tasks are unavailable for this account.'));
          body.personalTaskKind = 'publishing';
        }
        const saved = await ui.commit(pending, '/task-views/mine', body, 'POST', session);
        if (!saved?.id || !owns(saved) || isPublishing(saved) !== (body.personalTaskKind === 'publishing')) {
          throw new Error(caption('تعذّر تأكيد حفظ المهمة. راجع «مهامي» قبل المحاولة مجدداً.', 'Could not confirm the task. Check My Tasks before trying again.'));
        }
        ui.accept('tasks', saved, session);
        return saved;
      },
      saved => window.MoshTaskInbox49?.openTask(saved.id),
      caption('إنشاء المهمة', 'Create Task')
    );
    return true;
  }

  window.MoshPersonalTask = {available, completedAvailable, owns, isPersonal, isPublishing, open};
})();
