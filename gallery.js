(() => {
  const V = (document.currentScript.src.match(/[?&]v=(\d+)/) || [, ''])[1];
  const D = JSON.parse(document.getElementById('zg-data').textContent);
  const T = D.t;
  const cats = Object.fromEntries(D.cats.map(c => [c.slug, c]));
  const grid = document.querySelector('.zg-grid');
  const desc = document.querySelector('.zg-desc');
  const tiles = [...document.querySelectorAll('.zg-tile')];
  const chips = [...document.querySelectorAll('.zg-chips button')];
  const modal = document.querySelector('.zg-modal');
  const dialog = modal.querySelector('.zg-dialog');
  const player = modal.querySelector('video');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const zh = document.documentElement.lang.startsWith('zh');
  let current = 'all', list = [], at = 0;

  const esc = s => s.replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  const pad = i => String(i).padStart(3, '0');
  const title = k => zh ? D.tasks[k].zh : D.tasks[k].en;
  const sub = k => zh ? D.tasks[k].en : '';

  function show(slug, scroll) {
    current = cats[slug] ? slug : 'all';
    list = current === 'all'
      ? D.cats.flatMap(c => c.ids).sort((a, b) => D.tasks[b].succ - D.tasks[a].succ || a - b)
      : cats[current].ids;
    for (const el of [...tiles, ...chips]) el.classList.toggle('on', el.dataset.cat === current);
    desc.textContent = current === 'all' ? T.allDesc : `${cats[current].desc} ${cats[current].n} ${T.tasks} · ${Math.round(cats[current].sr)}% ${T.success}${T.shown.replace('{n}', cats[current].ids.length)}`;
    grid.innerHTML = list.map((k, n) => {
      const d = D.tasks[k], c = cats[d.cat];
      const dots = d.ok.map(o => `<i class="${o ? 'ok' : ''}"></i>`).join('');
      return `<button type="button" class="zg-card" data-k="${k}" style="--c:${c.color};animation-delay:${Math.min(n, 24) * 18}ms">
<span class="zg-thumb">${d.video ? `<img src="media/zs/t${pad(k)}.jpg?v=${V}" alt="" loading="lazy" width="384" height="216">` : `<span class="none">${esc(T.novideo)}</span>`}${d.video ? '<span class="play"></span>' : ''}</span>
<span class="zg-bd"><b>${esc(title(k))}</b>${zh ? `<small>${esc(sub(k))}</small>` : ''}<span class="zg-kind"><i></i>${esc(c.name)}<span>#${k}</span></span><span class="zg-score">${dots}<em>${d.succ} ${T.of5}</em></span></span></button>`;
    }).join('');
    if (history.replaceState) history.replaceState(null, '', current === 'all' ? location.pathname : `#${current}`);
    if (scroll) document.getElementById('tasks').scrollIntoView({behavior: reduce ? 'auto' : 'smooth'});
  }

  function open(n) {
    at = (n + list.length) % list.length;
    const k = list[at], d = D.tasks[k], c = cats[d.cat];
    dialog.style.setProperty('--c', c.color);
    dialog.classList.toggle('nov', !d.video);
    modal.querySelector('.zg-cat').textContent = c.name;
    modal.querySelector('#zg-title').textContent = `#${k} ${title(k)}`;
    modal.querySelector('.zg-ins').textContent = sub(k);
    modal.querySelector('.zg-ins').hidden = !zh;
    modal.querySelector('.zg-trials').innerHTML = d.trials.map((x, i) =>
      `<span class="${d.ok[i] ? 'ok' : ''}${i === d.shown ? ' shown' : ''}"><b>${T.trial} ${i + 1}${T.trialSuffix}</b>${esc(x)}</span>`).join('');
    modal.querySelector('.zg-meta').textContent = d.shown == null ? '' : T.speed.replace('{n}', d.shown + 1);
    player.pause();
    if (d.video) {
      player.src = `media/zs/t${pad(k)}.mp4?v=${V}`;
      player.poster = `media/zs/t${pad(k)}.jpg?v=${V}`;
      player.play().catch(() => {});
    } else player.removeAttribute('src');
    if (modal.hidden) {
      modal.hidden = false;
      document.body.style.overflow = 'hidden';
      modal.querySelector('.zg-x').focus();
    }
  }

  function close() {
    player.pause();
    player.removeAttribute('src');
    player.load();
    modal.hidden = true;
    document.body.style.overflow = '';
    grid.querySelector(`[data-k="${list[at]}"]`)?.focus();
  }

  for (const el of tiles) el.addEventListener('click', () => show(el.dataset.cat, true));
  for (const el of chips) el.addEventListener('click', () => show(el.dataset.cat, false));
  grid.addEventListener('click', e => {
    const card = e.target.closest('.zg-card');
    if (card) open(list.indexOf(+card.dataset.k));
  });
  modal.addEventListener('click', e => { if (e.target === modal) close(); });
  modal.querySelector('.zg-x').addEventListener('click', close);
  for (const b of modal.querySelectorAll('[data-step]')) b.addEventListener('click', () => open(at + +b.dataset.step));
  addEventListener('keydown', e => {
    if (modal.hidden) return;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowRight') open(at + 1);
    else if (e.key === 'ArrowLeft') open(at - 1);
  });

  // Tile loops play only while visible (and stay still under reduced motion).
  if (!reduce) {
    const io = new IntersectionObserver(es => {
      for (const e of es) {
        const v = e.target.querySelector('video');
        if (e.isIntersecting) v.play().catch(() => {}); else v.pause();
      }
    }, {threshold: .25});
    for (const el of tiles) io.observe(el);
  }

  show(location.hash.slice(1), !!cats[location.hash.slice(1)]);
})();
