// The conversation owns validation, the draft and sending. Read dropped files
// synchronously: browsers protect DataTransfer once the drop event returns.
(() => {
  'use strict';

  function hasFiles(transfer) {
    return transfer && (Array.from(transfer.types || []).includes('Files') ||
      Array.from(transfer.items || []).some(item => item.kind === 'file') || transfer.files?.length);
  }

  function droppedFiles(transfer) {
    const files = Array.from(transfer.files || []);
    if (files.length) return files;
    return Array.from(transfer.items || []).filter(item => item.kind === 'file')
      .map(item => item.getAsFile()).filter(Boolean);
  }

  // An image dragged from another web page can arrive as a link without file data.
  function imageLink(transfer) {
    return transfer?.getData && (/<img\b/i.test(transfer.getData('text/html')) ||
      /^(?:data:image\/|(?:https?|file):[^\r\n]*\.(?:png|jpe?g|gif|webp|avif|bmp|heic|tiff?)(?:[?#]|$))/i
        .test(transfer.getData('text/uri-list').trim()));
  }

  function mayContainWebImage(transfer) {
    return Array.from(transfer?.types || []).some(type => type === 'text/uri-list' || type === 'text/html');
  }

  function bind(element, onFiles, canAccept = () => true) {
    const highlight = 'chat-file-drop-active';
    const clear = () => element.classList.remove(highlight);
    function over(event) {
      const files = hasFiles(event.dataTransfer);
      if (!files && !mayContainWebImage(event.dataTransfer)) return;
      event.preventDefault();
      const allowed = canAccept();
      event.dataTransfer.dropEffect = allowed ? 'copy' : 'none';
      if (allowed && files) element.classList.add(highlight);
      else clear();
    }
    function leave(event) {
      if (!event.relatedTarget || !element.contains(event.relatedTarget)) clear();
    }
    function drop(event) {
      clear();
      if (event.defaultPrevented) return;
      const transfer = event.dataTransfer;
      const files = hasFiles(transfer);
      if (!files && !imageLink(transfer)) return;
      event.preventDefault();
      if (!canAccept()) return;
      const selection = droppedFiles(transfer);
      if (selection.length) onFiles(selection);
      else if (!files) window.MoshUI19?.toast(document.documentElement.lang === 'en'
        ? 'To attach this image, drop the file from your device.'
        : 'لإرفاق هالصورة، اسحب ملف الصورة من جهازك.');
    }
    element.addEventListener('dragover', over);
    element.addEventListener('dragleave', leave);
    element.addEventListener('drop', drop);
    return () => {
      clear();
      element.removeEventListener('dragover', over);
      element.removeEventListener('dragleave', leave);
      element.removeEventListener('drop', drop);
    };
  }

  // Dropping on the task details, sidebar or a read-only transcript should
  // leave the workspace open without adding the file to a different conversation.
  function guardWorkspace(event) {
    if (event.defaultPrevented || !event.target.closest?.(
      '.mw08-workspace, #emp47TaskOverlay, #standaloneTaskModal, #c09Communication[data-kind="chat"], .sc-app, .r34-chat-readonly, [data-chat34-task]'
    ) || event.target.closest('input[type="file"]')) return;
    if (hasFiles(event.dataTransfer) || (event.type === 'drop' ? imageLink(event.dataTransfer) : mayContainWebImage(event.dataTransfer))) {
      event.preventDefault();
      if (event.type === 'dragover') event.dataTransfer.dropEffect = 'none';
    }
  }
  document.addEventListener('dragover', guardWorkspace);
  document.addEventListener('drop', guardWorkspace);
  window.MoshChatFileDrop = Object.freeze({bind});
})();
