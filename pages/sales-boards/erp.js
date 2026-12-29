/* Resolve private JPEGs through the same permission and session checks as edits.
   Paths remain unchanged in the saved data, previews, PDFs and spreadsheets. */
(() => {
  'use strict';
  let allowed = false;
  try { allowed = parent !== window && parent.MoshSalesBoards?.ownsFrame(window) === true; } catch {}
  if (!allowed) {
    document.body.textContent = 'هذه الصفحة غير متاحة.';
    document.body.hidden = false;
    return;
  }
  document.body.hidden = false;
  // Keep the existing editor mounted so expanding never resets a draft.
  function expandTable(expanded) {
    if (!parent.MoshSalesBoards?.ownsFrame(window)) return false;
    window.frameElement.toggleAttribute('data-stock-zoom', expanded);
    return true;
  }
  expandTable(false);
  async function request(path, options) {
    if (parent === window || !parent.MoshSalesBoards) throw Error('افتح اللوحات من قسم المبيعات.');
    return parent.MoshSalesBoards.request(window, path, options);
  }
  const photos = new Map();
  async function photo(path, signal) {
    if (!/^\/media\/[a-f0-9]{48}$/.test(path)) throw Error('تعذّر فتح الصورة.');
    if (signal?.aborted) throw new DOMException('أُلغيت المعاينة.', 'AbortError');
    if (!photos.has(path)) {
      photos.set(path, request(path).then(blob=>URL.createObjectURL(blob)).catch(err=>{
        photos.delete(path);
        throw err;
      }));
    }
    return photos.get(path);
  }
  async function assign(img, path) {
    try {img.src = await photo(path);}
    catch {img.alt='تعذّر عرض الصورة';}
  }
  const seen = new WeakSet();
  const lazy = typeof IntersectionObserver==='undefined' ? null : new IntersectionObserver(entries=>{
    for (const item of entries) if(item.isIntersecting){
      lazy.unobserve(item.target);
      assign(item.target, item.target.dataset.boardPhoto);
    }
  }, {rootMargin:'300px'});
  const scan = root=>{
    if(root.nodeType!==1)return;
    const images = root.matches('img[data-board-photo]') ? [root] : root.querySelectorAll('img[data-board-photo]');
    for(const img of images) if(!seen.has(img)) {
      seen.add(img);
      if (lazy) lazy.observe(img);
      else assign(img, img.dataset.boardPhoto);
    }
  };
  new MutationObserver(records=>{
    for(const record of records)for(const node of record.addedNodes)scan(node);
  }).observe(document.body,{childList:true,subtree:true});
  window.MoshBoardAPI = Object.freeze({request,photo,assign,expandTable});
})();
