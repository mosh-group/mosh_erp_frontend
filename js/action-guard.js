/* Keep a user's action locked until its work settles. Independent controls stay usable. */
(() => {
  'use strict';
  const operations = new Map();
  const controls = new Map();
  const dispatches = [];
  let clearDispatches;

  function scope(control) {
    return control?.form && ['submit', 'image'].includes(control.type) ? control.form : control;
  }

  function unmark(element, entry) {
    element.removeAttribute('data-mosh-action-pending');
    for (const button of entry.announced) {
      if (button.getAttribute('aria-busy') === 'true') button.removeAttribute('aria-busy');
    }
  }

  function hold(element) {
    if (!element) return () => {};
    element = scope(element);
    let entry = controls.get(element);
    if (!entry) {
      entry = {count: 0, announced: []};
      controls.set(element, entry);
      element.setAttribute('data-mosh-action-pending', '');
      const buttons = element.tagName === 'FORM'
        ? Array.from(element.elements).filter(button => ['submit', 'image'].includes(button.type)) : [element];
      for (const button of buttons) {
        if (button.hasAttribute?.('aria-busy') === false) {
          button.setAttribute('aria-busy', 'true');
          entry.announced.push(button);
        }
      }
    }
    entry.count++;
    return () => {
      if (--entry.count || controls.get(element) !== entry) return;
      controls.delete(element);
      unmark(element, entry);
    };
  }

  function actionControl(event) {
    if (event.type === 'submit') return event.target;
    const target = event.target;
    const button = target.closest?.('button, input[type="submit"], input[type="image"], input[type="button"], [role="button"]');
    if (button) return scope(button);
    if (event.type === 'keydown' && target.tagName === 'INPUT') return target.form;
    return null;
  }

  function capture(event) {
    if (event.type === 'keydown' && (event.key !== 'Enter' || event.isComposing)) return;
    const element = actionControl(event);
    if (!element) return;
    // A submitter's click can start a write and still rely on its native form submission.
    // Let that activation reach the submit handler once, including implicit Enter submission.
    const activation = dispatches.at(-1);
    const nativeSubmit = event.type === 'submit' && activation?.element === element &&
      activation.event.type === 'click' && !activation.event.defaultPrevented &&
      event.submitter && event.submitter === activation.event.target.closest?.('button,input');
    if (controls.has(element) && !nativeSubmit) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    dispatches.push({event, element});
    // Native submit can be nested inside a click. Only events still dispatching own a write.
    if (clearDispatches === undefined) clearDispatches = setTimeout(() => {
      dispatches.length = 0;
      clearDispatches = undefined;
    }, 0);
  }
  for (const type of ['click', 'submit', 'keydown']) window.addEventListener(type, capture, true);

  // Legacy inline commands often start a save without returning its promise.
  function begin() {
    for (let i = dispatches.length - 1; i >= 0; i--) {
      if (dispatches[i].event.eventPhase !== Event.NONE) return hold(dispatches[i].element);
    }
  }
  function observe(promise) {
    const release = begin();
    if (release) promise.then(release, release);
    return promise;
  }

  // Commands with preparation before their first write take the lock before running any code.
  function run(key, callback, control) {
    const previous = operations.get(key);
    const element = control || (key?.nodeType === 1 ? key : null);
    if (previous) {
      if (element) {
        const release = hold(element);
        previous.then(release, release);
      }
      return previous;
    }
    let resolve, reject;
    const promise = new Promise((ok, fail) => { resolve = ok; reject = fail; });
    const release = hold(element);
    operations.set(key, promise);
    function finish() {
      release();
      if (operations.get(key) === promise) operations.delete(key);
    }
    try {
      Promise.resolve(callback()).then(value => { finish(); resolve(value); }, error => { finish(); reject(error); });
    } catch (error) {
      finish();
      reject(error);
    }
    return promise;
  }

  function reset() {
    operations.clear();
    for (const [element, entry] of controls) unmark(element, entry);
    controls.clear();
    dispatches.length = 0;
  }
  for (const type of ['mosh:session-expired', 'mosh:logout-complete']) document.addEventListener(type, reset);
  window.MoshActionGuard = {run, begin, observe};
})();
