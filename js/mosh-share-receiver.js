/* Load before sign-in. Only the signed-in composer should call take(). */
(function () {
  'use strict';
  if (window.MoshShareReceiver) return;
  const scope = new URL('./', location.href);
  const script = new URL('mosh-push-sw.js', scope).href;
  const token = location.hash.startsWith('#moshShare=') ? location.hash.slice('#moshShare='.length) : null;
  const worker = navigator.serviceWorker;
  const secure = window.isSecureContext && worker && (scope.protocol === 'https:' ||
    (scope.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(scope.hostname)));
  const account = () => String(window.MoshApi?.user?.id || '');
  let owner = account(), expiresAt = Date.now() + 300000, expiry;
  let present = token !== null, claimed = false, held = null;

  function forget() {
    clearTimeout(expiry);
    present = false;
    held = null;
  }

  function checkAccount() {
    const id = account();
    if (owner && id !== owner) forget();
    else if (id) owner = id;
  }

  function remember(value, deadline) {
    if (!present) return;
    if (Number.isFinite(deadline)) expiresAt = Math.min(expiresAt, deadline);
    held = value;
    expiry = setTimeout(() => { held = {error:true}; }, Math.max(0, expiresAt - Date.now()));
  }

  function claim() {
    return new Promise(resolve => {
      const channel = new MessageChannel();
      let finished = false;
      const finish = data => {
        if (finished) return;
        finished = true;
        clearTimeout(timer);
        channel.port1.close();
        remember(data?.result || {error:true}, data?.expiresAt);
        resolve();
      };
      const timer = setTimeout(() => finish(), 8000);
      channel.port1.onmessage = event => finish(event.data);
      channel.port1.onmessageerror = () => finish();
      const ask = active => {
        if (finished) return;
        if (!active || active.scriptURL !== script) return finish();
        try { active.postMessage({action:'TAKE_MOSH_SHARE', token}, [channel.port2]); }
        catch (_) { finish(); }
      };
      // Claim from the worker that received the POST before any script update.
      if (worker.controller) ask(worker.controller);
      else worker.ready.then(reg => ask(reg.scope === scope.href ? reg.active : null)).catch(() => finish());
    });
  }

  if (present) {
    try { history.replaceState(history.state, '', location.pathname + location.search); } catch (_) {}
    for (const name of ['mosh:logout-complete', 'mosh:session-expired']) document.addEventListener(name, forget);
    for (const name of ['mosh:login-complete', 'mosh:r19-ready']) document.addEventListener(name, checkAccount);
  }
  let ready;
  if (token === 'clipboard') remember({clipboard:true});
  else if (present) {
    if (secure && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(token)) {
      ready = claim().catch(() => remember({error:true}));
    } else remember({error:true});
  }

  // Shortcuts puts one tagged PDF in the local clipboard. Decode only after
  // an explicit paste. Never put document bytes or clipboard data in a URL.
  function decodePDF(value) {
    const max = 25 * 1024 * 1024, prefix = 'MOSH-PDF:';
    if (typeof value !== 'string' || !value.startsWith(prefix) ||
        value.length > prefix.length + 4 * Math.ceil(max / 3)) return null;
    const data = value.slice(prefix.length);
    if (data.length % 4 || !data.startsWith('JVBERi0') || /\s/.test(data)) return null;
    try {
      const binary = atob(data);
      if (binary.length > max || !/^%PDF-\d\.\d/.test(binary) || !binary.slice(-1024).includes('%%EOF')) return null;
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      return new File([bytes], 'WhatsApp.pdf', {type:'application/pdf'});
    } catch (_) { return null; }
  }

  window.MoshShareReceiver = Object.freeze({
    decodePDF,
    async take() {
      if (!present || claimed) return null;
      claimed = true;
      await ready;
      checkAccount();
      if (!present) return null;
      const result = Date.now() >= expiresAt ? {error:true} : held;
      forget();
      return result;
    },
  });

  // Share targets need an active worker even when Web Push is disabled.
  // Reuse the notification registration; never request notification permission.
  if (secure && token !== 'clipboard') {
    Promise.resolve(ready).then(() => worker.register(script, {scope:scope.href, updateViaCache:'none'}))
      .catch(() => { /* Some private browsing modes disable service workers. */ });
  }
})();
