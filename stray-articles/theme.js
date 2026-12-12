// Apply the saved theme before the first paint.
(() => {
  const root = document.documentElement;
  const key = 'stray-theme';
  const system = matchMedia('(prefers-color-scheme: dark)');
  let preference, button;

  function apply() {
    const dark = preference ? preference === 'dark' : system.matches;
    root.dataset.theme = dark ? 'dark' : 'light';
    if (!button) return;
    button.setAttribute('aria-checked', dark);
    button.title = dark ? '关闭夜间模式' : '开启夜间模式';
  }

  function restore() {
    try {
      const saved = localStorage.getItem(key);
      preference = ['dark', 'light'].includes(saved) ? saved : null;
    } catch { /* Keep the in-memory choice when storage is blocked. */ }
    apply();
  }

  restore();
  system.addEventListener('change', apply);
  window.addEventListener('storage', event => {
    if (!event.key || event.key === key) restore();
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) restore();
  });

  document.addEventListener('DOMContentLoaded', () => {
    const control = document.querySelector('.theme-control');
    if (!control) return;
    control.innerHTML = `<button class="theme-toggle" type="button" role="switch" aria-label="夜间模式" aria-checked="false" title="开启夜间模式" data-theme-toggle>
      <span class="theme-toggle__track" aria-hidden="true"><span class="theme-toggle__thumb">
        <svg class="theme-icon theme-icon--sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="3.5"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/></svg>
        <span class="theme-icon theme-icon--moon"></span>
      </span></span>
    </button>`;
    button = control.querySelector('button');
    apply();
    root.dataset.themeReady = 'true';
    button.addEventListener('click', () => {
      preference = root.dataset.theme === 'dark' ? 'light' : 'dark';
      apply();
      try { localStorage.setItem(key, preference); } catch { /* Session only. */ }
    });
  });
})();
