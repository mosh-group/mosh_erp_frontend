(function () {
  'use strict';

  const account = () => window.MoshApi?.user;
  // Previously recorded personal work remains accessible and can still be completed.
  const isPersonal = task => task?.origin === 'personal-task';
  const isPublishing = task => isPersonal(task) && task.personalTaskKind === 'publishing';
  const linked = user => !!(user?.employeeId && user.active !== false && !user.mustChange);

  function completedAvailable() {
    const user = account();
    return linked(user) && (typeof user.personalTaskCompleted === 'boolean'
      ? user.personalTaskCompleted : window.MoshAuth37?.can?.('personalTaskCompleted', user) === true);
  }

  function owns(task) {
    const user = account();
    return linked(user) && isPersonal(task)
      && String(task.creatorId ?? '') === String(user.id)
      && String(task.assigneeId ?? '') === String(user.employeeId);
  }

  window.MoshPersonalTask = {completedAvailable, owns, isPersonal, isPublishing};
})();
