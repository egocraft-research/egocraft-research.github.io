(() => {
  const hero = document.querySelector('.hero-ego');
  if (!hero) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Title: split into words → letters so each letter can react on hover.
  const h1 = hero.querySelector('h1');
  let i = 0;
  const split = (node, brand) => {
    for (const child of [...node.childNodes]) {
      if (child.nodeType === Node.TEXT_NODE) {
        const frag = document.createDocumentFragment();
        for (const part of child.textContent.split(/(\s+)/)) {
          if (!part) continue;
          if (/^\s+$/.test(part)) { frag.append(' '); continue; }
          const w = document.createElement('span');
          w.className = 'w';
          for (const c of part) {
            const s = document.createElement('span');
            s.className = 'ch';
            s.textContent = c;
            s.style.setProperty('--i', i++);
            w.append(s);
          }
          frag.append(w);
        }
        child.replaceWith(frag);
      } else if (child.nodeType === Node.ELEMENT_NODE) {
        split(child, brand || child.classList.contains('brand-mark'));
      }
    }
  };
  if (h1) {
    h1.setAttribute('aria-label', h1.textContent.trim());
    split(h1, false);
    const brand = [...h1.querySelectorAll('.brand-mark .ch')];
    const a = [0x3f, 0x6f, 0xe6], b = [0x86, 0x59, 0xab];
    brand.forEach((s, k) => {
      const t = brand.length > 1 ? k / (brand.length - 1) : 0;
      s.style.setProperty('--k', k);
      s.style.setProperty('--c', `rgb(${a.map((v, j) => Math.round(v + (b[j] - v) * t)).join(',')})`);
    });
    for (const s of h1.querySelectorAll('.ch')) s.setAttribute('aria-hidden', 'true');
  }

  // Authors: surface affiliations from the superscript titles as a hover bubble.
  for (const p of hero.querySelectorAll('.credit-person')) {
    const sup = p.querySelector('sup[title]');
    if (sup) p.dataset.affil = sup.title;
  }

  // Pointer: spotlight through the mask + gentle parallax of the data wall.
  let raf = 0, mx = 0, my = 0;
  const apply = () => {
    raf = 0;
    const r = hero.getBoundingClientRect();
    hero.style.setProperty('--mx', `${mx - r.left}px`);
    hero.style.setProperty('--my', `${my - r.top}px`);
    hero.style.setProperty('--px', (((mx - r.left) / r.width) - .5).toFixed(3));
    hero.style.setProperty('--py', (((my - r.top) / r.height) - .5).toFixed(3));
  };
  if (!reduce && matchMedia('(hover: hover)').matches) {
    hero.addEventListener('pointermove', e => {
      mx = e.clientX; my = e.clientY;
      if (!raf) raf = requestAnimationFrame(apply);
    }, {passive: true});
    hero.addEventListener('pointerleave', () => {
      hero.style.setProperty('--px', 0);
      hero.style.setProperty('--py', 0);
    });
  }

  // Only decode the background while the hero is on screen.
  const videos = [...hero.querySelectorAll('.ego-wall video')];
  let inView = true;
  const wanted = () => inView && !reduce && !document.hidden;
  const sync = () => {
    hero.classList.toggle('is-off', !inView);
    for (const v of videos) wanted() ? v.paused && v.play().catch(() => {}) : v.pause();
  };
  // Browsers may pause muted autoplay video when the tab is backgrounded; resume it.
  for (const v of videos) v.addEventListener('pause', () => { if (wanted()) setTimeout(sync, 300); });
  document.addEventListener('visibilitychange', sync);
  new IntersectionObserver(([e]) => { inView = e.isIntersecting; sync(); }, {threshold: 0}).observe(hero);
})();
