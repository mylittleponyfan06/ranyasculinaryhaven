// Only wait for images needed in the first screen; lazy images never block browsing.
(() => {
  const visibleImages = [...document.images].filter(img => {
    const box = img.getBoundingClientRect();
    return box.top < innerHeight && box.bottom > 0 && !img.complete;
  });
  if (!visibleImages.length) return;

  const loader = document.createElement('div');
  loader.className = 'media-loader';
  loader.setAttribute('role', 'status');
  loader.setAttribute('aria-live', 'polite');
  loader.innerHTML = `<div class="loader-content">
    <svg class="oven-loader" viewBox="0 0 240 210" aria-hidden="true">
      <rect x="23" y="18" width="194" height="175" rx="15" fill="#dfa5b2" stroke="#713246" stroke-width="4"/>
      <path d="M24 57h192" stroke="#713246" stroke-width="4"/>
      <g fill="#fff4e7" stroke="#713246" stroke-width="3"><circle cx="66" cy="38" r="8"/><circle cx="120" cy="38" r="8"/><circle cx="174" cy="38" r="8"/></g>
      <path d="M58 73h124" stroke="#713246" stroke-width="7" stroke-linecap="round"/>
      <rect x="43" y="88" width="154" height="85" rx="10" fill="#542334"/>
      <rect x="49" y="94" width="142" height="72" rx="7" fill="#f6cb7a" opacity=".2"/>
      <g class="loaf-steam" fill="none" stroke="#ffe0bd" stroke-width="2.5" stroke-linecap="round"><path d="M91 124q-7-7 0-14t0-12"/><path d="M121 121q-7-7 0-14t0-12"/><path d="M151 124q-7-7 0-14t0-12"/></g>
      <g class="rising-loaf">
        <path d="M70 153v-13c0-20 17-31 50-31s50 11 50 31v13Z" fill="#e8af59" stroke="#9a6030" stroke-width="3"/>
        <path d="m94 121-5 14m30-17-5 15m30-11-5 14" stroke="#fff0c5" stroke-width="5" stroke-linecap="round"/>
      </g>
      <path d="M61 155h118l-7 8H68Z" fill="#b58b74"/>
      <path d="M38 195v7m164-7v7" stroke="#713246" stroke-width="6" stroke-linecap="round"/>
    </svg>
    <p>Something’s baking<span class="loader-dots" aria-hidden="true">…</span></p>
    <span>Getting the photos ready</span>
  </div>`;
  document.body.append(loader);
  const loaded = visibleImages.map(img => new Promise(resolve => {
    if (img.complete) return resolve();
    img.addEventListener('load', resolve, {once:true});
    img.addEventListener('error', resolve, {once:true});
  }));
  const minimum = new Promise(resolve => setTimeout(resolve, 450));
  let timeout;
  const deadline = new Promise(resolve => { timeout = setTimeout(resolve, 8000); });
  Promise.race([Promise.all([...loaded, minimum]), deadline]).then(() => {
    clearTimeout(timeout);
    loader.classList.add('is-ready');
    setTimeout(() => loader.remove(), 250);
  });
  // Restoring a page from browser history should never restore an old loading screen.
  addEventListener('pageshow', event => { if (event.persisted) loader.remove(); }, {once:true});
})();
