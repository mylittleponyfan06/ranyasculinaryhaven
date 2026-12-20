// Progressive enhancement: dishes and notes remain usable without JavaScript.
(() => {
  const header = document.querySelector('.site-header');
  if (header) {
    const updateHeader = () => header.classList.toggle('is-scrolled', window.scrollY > 24);
    let scheduled = false;
    addEventListener('scroll', () => {
      if (scheduled) return;
      scheduled = true;
      requestAnimationFrame(() => { updateHeader(); scheduled = false; });
    }, {passive:true});
    updateHeader();
  }
  // With a birth year only, use the age reached this year rather than guess a birthday.
  document.querySelectorAll('[data-birth-year]').forEach(label => {
    const year = Number(new Intl.DateTimeFormat('en', {year:'numeric',timeZone:'Asia/Singapore'}).format(new Date()));
    const age = year - Number(label.dataset.birthYear);
    if (age >= 0) label.textContent = ` · Turning ${age} this year`;
  });
  const cards = [...document.querySelectorAll('.dish-card')];
  if (!cards.length) return;
  const tools = document.querySelector('.collection-tools');
  if (!tools) {
    const openBake = () => { const card = document.getElementById(location.hash.slice(1)); if (card?.classList.contains('dish-card')) { card.open = true; requestAnimationFrame(() => { card.scrollIntoView({block:'start'}); card.querySelector('summary').focus({preventScroll:true}); }); } };
    addEventListener('hashchange', openBake); openBake(); return;
  }
  const input = document.querySelector('#dish-search');
  const buttons = [...document.querySelectorAll('[data-filter]')];
  let active = 'All';
  tools.hidden = false;
  function filter() {
    const query = input.value.trim().toLocaleLowerCase();
    let count = 0;
    cards.forEach(card => {
      const show = (active === 'All' || card.dataset.tags.split('|').includes(active)) && card.dataset.search.includes(query);
      card.hidden = !show;
      if (show) count++;
    });
    buttons.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.filter === active)));
    document.querySelector('#work-count').textContent = `${count} of ${cards.length} entries · Open any card to read more.`;
    document.querySelector('.no-results').hidden = count !== 0;
  }
  buttons.forEach(b => b.addEventListener('click', () => { active = b.dataset.filter; filter(); }));
  input.addEventListener('input', filter);
  document.querySelector('#reset-filters').addEventListener('click', () => { active = 'All'; input.value = ''; filter(); input.focus(); });
  function openFromHash() {
    const target = document.getElementById(location.hash.slice(1));
    if (!target?.classList.contains('dish-card')) return;
    active = 'All'; input.value = ''; filter(); target.open = true;
    requestAnimationFrame(() => { target.scrollIntoView({block:'start'}); target.querySelector('summary').focus({preventScroll:true}); });
  }
  // A second click on a shelf link should reopen its card even if the hash is unchanged.
  document.querySelectorAll('.shelf-link').forEach(link => link.addEventListener('click', () => {
    if (link.hash === location.hash) openFromHash();
  }));
  addEventListener('hashchange', openFromHash);
  filter(); openFromHash();
})();
