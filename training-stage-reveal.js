(() => {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const observer = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      const items = target.matches('.stage-flow') ? [...target.children] : [target.firstElementChild];
      for (const [index, item] of items.entries()) {
        item.getAnimations().filter(a => a.id === 'stage-reveal').forEach(a => a.cancel());
        if (isIntersecting && !motion.matches) {
          item.animate([{clipPath:'inset(0 100% 0 0)'}, {clipPath:'inset(0 0% 0 0)'}],
            {id:'stage-reveal', duration:650, delay:index * 110, easing:'ease-out', fill:'backwards'});
        }
      }
    }
  }, {threshold:0.12});
  document.querySelectorAll('.stage-chart .stage-flow').forEach(flow => observer.observe(flow));
  // Observe a stable box: clipping the observed bar itself changes its intersection.
  for (const bar of document.querySelectorAll('.stage-chart .stage-bars')) {
    const viewport = document.createElement('div');
    viewport.style.display = 'flow-root';
    bar.before(viewport);
    viewport.append(bar);
    observer.observe(viewport);
  }
  motion.addEventListener('change', () => {
    if (motion.matches) document.getAnimations().filter(a => a.id === 'stage-reveal').forEach(a => a.cancel());
  });
})();
