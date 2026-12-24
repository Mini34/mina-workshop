// Apply the palette and route old bookmarks before loading the page modules.
(() => {
  // Keep passes on a single, dedicated origin across both public entry points.
  if (location.origin === 'https://mini34.github.io' &&
      /^\/signal-and-self\/(?:index\.html|workbench\.html)?$/.test(location.pathname)) {
    const target = location.pathname.endsWith('/workbench.html') ? 'workbench.html' : '';
    location.replace('https://minasoliman.ca/' + target + location.search + location.hash);
    return;
  }
  const root = document.documentElement;
  root.classList.add('js');
  const query = new URLSearchParams(location.search);
  const active = query.get('cover');
  root.dataset.theme = ['flux', 'bloom'].includes(active) ? active : 'stack';
  root.classList.toggle('motion-off', query.get('motion') === 'off');
  // Opt in before the first paint. If a browser skips or aborts the
  // snapshot, ease the incoming page in without delaying the link.
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const motionOff = () => reduced.matches || root.classList.contains('motion-off');
  function enterPage() {
    if (!motionOff() && document.referrer.startsWith(location.origin + '/')) {
      root.classList.add('page-arrival');
    }
  }
  window.addEventListener('pageswap', event => {
    if (motionOff()) event.viewTransition?.skipTransition();
    root.classList.remove('page-arrival');
  });
  if ('onpagereveal' in window) {
    window.addEventListener('pagereveal', event => {
      const transition = event.viewTransition;
      if (!transition) return enterPage();
      if (motionOff()) transition.skipTransition();
      transition.ready.catch(enterPage);
    });
  } else enterPage();

  const isCover = /\/(?:index\.html)?$/.test(location.pathname);

  function legacyLink() {
    if (!isCover || !location.hash) return;
    const key = location.hash.slice(1);
    if (['home', 'main'].includes(key)) return;
    // Portfolio links in issued résumés and cover letters pair an interest
    // with a project. Open those on the cover and keep the interest.
    if (/^project-(?!index$)/.test(key) && new URLSearchParams(location.search).has('focus')) {
      history.replaceState(history.state, '', location.pathname + location.search);
      return;
    }
    const page = /^(?:workshop|stations|certificates|bench-\w+)$/.test(key) ? 'workbench'
      : /^(?:about|contact|research)$/.test(key) ? key
      : /^(?:projects|selected-work|study|project-.+|work-.+|entry-.+|utwind-.+|utek.*|safespool.*|power-quality)$/.test(key) ? 'projects' : '';
    if (page) location.replace(page + '.html' + location.search + location.hash);
  }
  legacyLink();
  window.addEventListener('hashchange', legacyLink);

  window.portfolioURL = href => {
    const url = new URL(href, location.href);
    if (root.dataset.theme === 'stack') url.searchParams.delete('cover');
    else url.searchParams.set('cover', root.dataset.theme);
    if (root.classList.contains('motion-off')) url.searchParams.set('motion','off');
    else url.searchParams.delete('motion');
    const current = new URLSearchParams(location.search);
    for (const name of ['focus','brief']) {
      const key = current.get(name);
      if (key && /^[a-z-]{1,36}$/.test(key)) url.searchParams.set(name, key);
      else url.searchParams.delete(name);
    }
    return url.href;
  };

  function updateLinks() {
    for (const link of document.links) {
      if (link.origin !== location.origin || link.getAttribute('href').startsWith('#') ||
          !/(?:\/|\.html)$/.test(link.pathname)) continue;
      link.href = window.portfolioURL(link.href);
    }
    document.querySelector('meta[name="theme-color"]').content =
      {stack:'#04050a',flux:'#faf6f1',bloom:'#e1eaf7'}[root.dataset.theme];
  }

  // Someone who came from a private employer page always sees a way back to it. This tab knows
  // the page it came from. Otherwise this browser may remember one for 90 days.
  function employerLink() {
    const saved = (store, key) => {
      try { return JSON.parse(window[store].getItem(key)); } catch { return null; }
    };
    const kept = saved('localStorage','employer-page');
    const page = saved('sessionStorage','employer-visit') ?? (kept?.until > Date.now() ? kept : null);
    const back = page?.back, home = document.querySelector('.folio-mark, .cover-nav .signature');
    if (!home) return;
    if (!/^\/for(?:\.html)?(?:\?\w+)?(?:#[\w-]+)?$/.test(back ?? '')) return;
    const link = document.createElement('a');
    link.className = 'employer-back';
    link.href = back;
    link.textContent = '← Your page';
    if (typeof page.employer === 'string' && page.employer) {
      const name = document.createElement('span');
      name.textContent = page.employer.slice(0,80);
      link.append(' ',name);
    }
    home.after(link);
  }

  document.addEventListener('portfolio:focus', updateLinks);
  function init() {
    employerLink();
    updateLinks();
    new MutationObserver(updateLinks).observe(root,{attributes:true,attributeFilter:['data-theme','class']});
    const toggle = document.querySelector('.site-menu');
    const links = document.querySelector('#page-links');
    function menu(open) {
      toggle.setAttribute('aria-expanded', String(open));
      links.classList.toggle('is-open',open);
    }
    toggle.addEventListener('click', event => {
      menu(!links.classList.contains('is-open'));
      if (!event.detail && links.classList.contains('is-open')) links.querySelector('a').focus({preventScroll:true});
    });
    document.addEventListener('focusin', event => {
      if (!links.contains(event.target) && event.target!==toggle) menu(false);
    });
    document.addEventListener('click', event => {
      if (!toggle.contains(event.target)) menu(false);
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && links.classList.contains('is-open')) {
        menu(false);
        toggle.focus();
      }
    });

    const dialog = document.querySelector('#resume-dialog');
    // Preserve the native download in the same user gesture as the preview.
    document.querySelector('#resume-link').addEventListener('click', event => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (!dialog.open) dialog.showModal();
      dialog.querySelector('.resume-page').scrollTop = 0;
    });
    dialog.addEventListener('click', event => {
      if (event.target !== dialog) return;
      const box = dialog.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right ||
          event.clientY < box.top || event.clientY > box.bottom) dialog.close();
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
