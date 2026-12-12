(() => {
  const compact = matchMedia('(max-width: 960px)');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const timing = { duration: 800, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'both' };
  const controls = document.querySelectorAll('.education-disclosure, .reading-directory, .reading-group');

  function setup(details) {
    const summary = details.querySelector(':scope > summary');
    const panel = details.querySelector(':scope > .reading-panel, :scope > .education-panel');
    const directory = details.matches('.reading-directory');
    let expanded = directory ? !compact.matches : details.open;
    let animation;

    function sync() {
      details.dataset.expanded = String(expanded);
      summary.setAttribute('aria-expanded', expanded);
      panel.setAttribute('aria-hidden', !expanded);
      panel.inert = !expanded;
    }

    function finish() {
      details.open = expanded;
      animation?.cancel();
      animation = null;
      sync();
    }

    summary.addEventListener('click', event => {
      event.preventDefault();
      if (details.matches('.education-disclosure') && getComputedStyle(document.documentElement).scrollBehavior === 'smooth') {
        window.scrollTo({ top: scrollY, left: scrollX, behavior: 'instant' });
      }
      expanded = !expanded;
      if (reducedMotion.matches || !panel.animate) return finish();

      // Capture the visible frame before reversing an in-progress transition.
      const height = details.open ? panel.getBoundingClientRect().height : 0;
      const opacity = details.open ? getComputedStyle(panel).opacity : 0;
      animation?.cancel();
      details.open = true;
      sync();
      const target = expanded ? panel.firstElementChild.getBoundingClientRect().height : 0;
      animation = panel.animate([
        { height: height + 'px', opacity },
        { height: target + 'px', opacity: expanded ? 1 : 0 }
      ], timing);
      animation.onfinish = event => {
        if (event.target === animation) finish();
      };
    });

    details.addEventListener('toggle', () => {
      if (animation) return;
      expanded = details.open;
      sync();
    });
    finish();
    return resetLayout => {
      if (directory && resetLayout) expanded = !compact.matches;
      finish();
    };
  }

  const resets = Array.from(controls, setup);
  compact.addEventListener('change', () => resets.forEach(reset => reset(true)));
  reducedMotion.addEventListener('change', () => {
    if (reducedMotion.matches) resets.forEach(reset => reset(false));
  });
  let width = window.innerWidth;
  window.addEventListener('resize', () => {
    if (width === window.innerWidth) return;
    width = window.innerWidth;
    resets.forEach(reset => reset(false));
  });
})();
