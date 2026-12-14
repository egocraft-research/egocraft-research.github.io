/* Page-level reading aids: progress bar, floating dock (contents + back to top),
   copyable heading links, BibTeX copy, and an image lightbox. */
(() => {
  const zh = document.documentElement.lang.startsWith('zh');
  const L = (en, cn) => zh ? cn : en;
  const header = document.querySelector('header');
  const hero = document.querySelector('.hero');
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

  /* ---------- toast ---------- */
  const toast = el('div', 'ux-toast');
  toast.setAttribute('role', 'status');
  document.body.append(toast);
  let toastTimer = 0;
  const say = msg => {
    toast.textContent = msg;
    toast.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('on'), 1600);
  };
  const copy = async text => {
    try { await navigator.clipboard.writeText(text); return true; } catch {
      const ta = el('textarea'); ta.value = text; ta.style.cssText = 'position:fixed;opacity:0';
      document.body.append(ta); ta.select();
      const ok = document.execCommand('copy'); ta.remove(); return ok;
    }
  };

  /* ---------- reading progress ---------- */
  const bar = el('div', 'ux-progress');
  header?.append(bar);

  /* ---------- floating dock ---------- */
  const dock = el('div', 'ux-dock');
  const tocBtn = el('button', 'ux-fab ux-toc-btn', `<span aria-hidden="true">☰</span><b>${L('Contents', '目录')}</b>`);
  const topBtn = el('button', 'ux-fab ux-top-btn', '<span aria-hidden="true">↑</span>');
  tocBtn.type = topBtn.type = 'button';
  topBtn.setAttribute('aria-label', L('Back to top', '返回顶部'));
  tocBtn.setAttribute('aria-expanded', 'false');
  dock.append(tocBtn, topBtn);
  document.body.append(dock);
  topBtn.addEventListener('click', () => window.scrollTo({top: 0, behavior: 'smooth'}));

  const sheet = el('div', 'ux-sheet');
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-label', L('Contents', '目录'));
  sheet.innerHTML = `<div class="ux-sheet-panel"><div class="ux-sheet-head"><b>${L('Contents', '目录')}</b><button type="button" class="ux-x" aria-label="${L('Close', '关闭')}">×</button></div><nav></nav></div>`;
  document.body.append(sheet);
  const sheetNav = sheet.querySelector('nav');
  const tocList = document.querySelector('.toc nav > ul');
  const closeSheet = () => { sheet.classList.remove('on'); tocBtn.setAttribute('aria-expanded', 'false'); };
  tocBtn.addEventListener('click', () => {
    if (!tocList) return;
    sheetNav.replaceChildren(tocList.cloneNode(true));
    sheet.classList.add('on');
    tocBtn.setAttribute('aria-expanded', 'true');
    sheetNav.querySelector('[aria-current]')?.scrollIntoView({block: 'center'});
  });
  sheet.addEventListener('click', e => {
    if (e.target === sheet || e.target.closest('.ux-x') || e.target.closest('a')) closeSheet();
  });

  let queued = false;
  const update = () => {
    queued = false;
    const max = document.documentElement.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${max > 0 ? Math.min(1, scrollY / max) : 0})`;
    dock.classList.toggle('on', scrollY > (hero ? hero.offsetHeight * .8 : 600));
  };
  const schedule = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
  addEventListener('scroll', schedule, {passive: true});
  addEventListener('resize', schedule);
  update();

  /* ---------- copyable heading links ---------- */
  for (const h of document.querySelectorAll('article section > h2[id], article section > h3[id]')) {
    const a = el('a', 'ux-anchor', '#');
    a.href = `#${h.id}`;
    a.setAttribute('aria-label', L('Copy link to this section', '复制本节链接'));
    a.addEventListener('click', async e => {
      e.preventDefault();
      const url = new URL(location.href);
      url.hash = h.id;
      url.searchParams.delete('read');
      try { history.replaceState(history.state, '', url.href); } catch { /* file:// may refuse */ }
      h.scrollIntoView({behavior: 'smooth'});
      say(await copy(url.href) ? L('Link copied', '链接已复制') : url.href);
    });
    h.append(a);
  }

  /* ---------- BibTeX copy ---------- */
  for (const pre of document.querySelectorAll('pre.bib')) {
    const wrap = el('div', 'ux-bib');
    pre.replaceWith(wrap);
    const btn = el('button', 'ux-copy', L('Copy', '复制'));
    btn.type = 'button';
    btn.addEventListener('click', async () => {
      if (await copy(pre.textContent)) {
        btn.textContent = L('Copied', '已复制');
        btn.classList.add('done');
        setTimeout(() => { btn.textContent = L('Copy', '复制'); btn.classList.remove('done'); }, 1600);
      }
    });
    wrap.append(pre, btn);
  }

  /* ---------- image lightbox ---------- */
  const box = el('div', 'ux-lightbox', `<button type="button" class="ux-x" aria-label="${L('Close', '关闭')}">×</button><img alt=""><p></p>`);
  box.setAttribute('role', 'dialog');
  document.body.append(box);
  const boxImg = box.querySelector('img'), boxCap = box.querySelector('p');
  const closeBox = () => box.classList.remove('on');
  document.addEventListener('click', e => {
    const a = e.target.closest('a.paper-img');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    const img = a.querySelector('img');
    boxImg.src = a.href;
    boxImg.alt = img?.alt || '';
    const cap = a.nextElementSibling?.classList.contains('caption') ? a.nextElementSibling : null;
    boxCap.textContent = cap?.textContent.trim() || img?.alt || '';
    box.classList.add('on');
  });
  box.addEventListener('click', e => { if (e.target !== boxImg) closeBox(); });

  addEventListener('keydown', e => { if (e.key === 'Escape') { closeBox(); closeSheet(); } });
})();
