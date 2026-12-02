(() => {
  const key = 'vivacom-theme';
  const isTheme = value => value === 'light' || value === 'dark';
  let url = new URL(location.href);
  // Local previews can isolate storage per page.
  let useLinkTheme = url.protocol === 'file:';
  const read = () => {
    let stored;
    try { stored = localStorage.getItem(key); } catch { useLinkTheme = true; }
    const linked = useLinkTheme && url.searchParams.get('theme');
    return isTheme(linked) ? linked : stored;
  };
  const save = value => {
    try { localStorage.setItem(key, value); } catch { useLinkTheme = true; }
    if (useLinkTheme) {
      url = new URL(location.href);
      url.searchParams.set('theme', value);
      try { history.replaceState(history.state, '', url); } catch {}
    }
  };

  const root = document.documentElement;
  const system = matchMedia('(prefers-color-scheme: dark)');
  const active = () => root.dataset.theme || (system.matches ? 'dark' : 'light');
  const metas = document.querySelectorAll('meta[name="theme-color"]');
  let button;

  function reflect() {
    const dark = active() === 'dark';
    button?.setAttribute('aria-pressed', String(dark));
    for (const meta of metas) {
      const useDark = root.dataset.theme ? dark : meta.media.includes('dark');
      meta.content = useDark ? '#211823' : '#f9f5ed';
    }
    if (button && useLinkTheme) {
      for (const link of document.links) {
        const page = link.getAttribute('href').match(/^([\w-]+\.html)(?:[?#]|$)/);
        if (!page) continue;
        const destination = new URL(link.href);
        if (root.dataset.theme) destination.searchParams.set('theme', root.dataset.theme);
        else destination.searchParams.delete('theme');
        link.href = page[1] + destination.search + destination.hash;
      }
    }
  }

  function apply(value) {
    if (isTheme(value)) root.dataset.theme = value;
    else delete root.dataset.theme;
    reflect();
  }

  apply(read());

  document.addEventListener('DOMContentLoaded', () => {
    button = document.querySelector('.theme-switch');
    if (!button) return;
    reflect();
    button.hidden = false;

    button.addEventListener('click', () => {
      const next = active() === 'dark' ? 'light' : 'dark';
      root.classList.add('changing-light');
      save(next);
      apply(next);
    });
  });

  system.addEventListener('change', reflect);
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) apply(read());
  });
  window.addEventListener('pageshow', () => apply(read()));
})();
