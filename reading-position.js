(() => {
  const link = document.querySelector('.nav .lang, .nav a[lang]');
  const sections = [...document.querySelectorAll('section[id]')];
  const marker = () => document.querySelector('header').getBoundingClientRect().height + 12;
  const blocks = section => [...section.children].filter(el => el.getBoundingClientRect().height > 0);
  const openPanels = () => [...document.querySelectorAll('#task-radar details')];
  function locate(elements) {
    return elements.filter(el => el.getBoundingClientRect().top <= marker()).pop() || elements[0];
  }
  link?.addEventListener('click', () => {
    const section = locate(sections);
    const children = blocks(section);
    const block = locate(children) || section;
    const rect = block.getBoundingClientRect();
    const target = new URL(link.href);
    target.hash = section.id;
    target.searchParams.set('read', JSON.stringify({
      stage: document.querySelector('.stage-chart input:checked')?.id,
      index: children.indexOf(block),
      offset: (marker() - rect.top) / Math.max(rect.height, 1),
      metric: document.getElementById('metric-1')?.checked ? 1 : 0,
      panels: openPanels().map(el => el.open),
      top: window.scrollY === 0,
      bottom: window.scrollY + innerHeight >= document.documentElement.scrollHeight - 2
    }));
    link.href = target.href;
  });
  const url = new URL(location.href);
  const section = sections.find(el => '#' + el.id === url.hash);
  if (!section || !url.searchParams.has('read')) return;
  let state;
  try { state = JSON.parse(url.searchParams.get('read')); } catch { return; }
  if (!state || !Number.isFinite(state.offset)) return;
  if (/^stage-[012]$/.test(state.stage)) {
    const stage = document.getElementById(state.stage);
    if (stage) stage.checked = true;
  }
  const metric = document.getElementById(state.metric === 1 ? 'metric-1' : 'metric-0');
  if (metric) metric.checked = true;
  openPanels().forEach((el, i) => { el.open = !!state.panels?.[i]; });
  function restore() {
    const block = blocks(section)[state.index] || section;
    const rect = block.getBoundingClientRect();
    const top = state.top ? 0 : state.bottom ? document.documentElement.scrollHeight :
      scrollY + rect.top + state.offset * rect.height - marker();
    window.scrollTo({top, behavior: 'instant'});
  }
  const engage = new AbortController();
  let moved = false;
  for (const event of ['wheel','touchstart','pointerdown','keydown']) {
    window.addEventListener(event, () => { moved = true; }, {passive:true, signal:engage.signal});
  }
  const loaded = document.readyState === 'complete' ? Promise.resolve() :
    new Promise(resolve => window.addEventListener('load', resolve, {once:true}));
  requestAnimationFrame(restore);
  Promise.all([loaded, document.fonts.ready]).then(() => requestAnimationFrame(() => {
    if (!moved) restore();
    engage.abort();
    url.searchParams.delete('read');
    try { history.replaceState(history.state, '', url.href); } catch { /* Local file URLs may restrict history changes. */ }
  }));
})();

(() => {
  if (document.querySelector('.nav a[lang][href^="ablations-"]')) return;
  const entries = [...document.querySelectorAll('.toc a[href^="#"]')]
    .map(link => ({link, target: document.getElementById(link.hash.slice(1))}))
    .filter(entry => entry.target);
  const header = document.querySelector('header');
  let current;
  let queued = false;
  function update() {
    queued = false;
    const marker = (header?.offsetHeight || 0) + 32;
    let next;
    for (const {link, target} of entries) {
      const rect = target.getBoundingClientRect();
      if (rect.top <= marker && rect.bottom > marker) next = link;
    }
    if (entries.length && innerHeight + scrollY >= document.documentElement.scrollHeight - 2) {
      next = entries[entries.length - 1].link;
    }
    if (next === current) return;
    current?.removeAttribute('aria-current');
    next?.setAttribute('aria-current', 'location');
    current = next;
  }
  function schedule() {
    if (!queued) {
      queued = true;
      requestAnimationFrame(update);
    }
  }
  window.addEventListener('scroll', schedule, {passive:true});
  window.addEventListener('resize', schedule);
  window.addEventListener('pageshow', schedule);
  document.fonts.ready.then(schedule);
  update();
})();
