(() => {
  const zh = document.documentElement.lang.startsWith('zh');
  const label = (cn, en) => zh ? cn : en;
  function element(tag, className, text) {
    const node = document.createElement(tag);
    node.className = className;
    node.textContent = text || '';
    return node;
  }
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  for (const chart of document.querySelectorAll('[data-result-bars]')) {
    const kind = chart.dataset.resultBars;
    const few = kind === 'fewshot';
    const horizontal = chart.dataset.layout === 'horizontal';
    const table = few ? chart.previousElementSibling : chart.nextElementSibling.nextElementSibling.querySelector('table');
    const data = Array.from(table.tBodies[0].rows, row => Array.from(row.cells, cell => cell.textContent.trim()));
    const series = kind === 'mano' ? [label('仅腕部姿态','Wrist pose only'), label('腕部姿态 + MANO','Wrist pose + MANO')] :
      Array.from(table.tHead.rows[few ? 0 : 1].cells).slice(few ? 1 : 0, few ? 3 : 2).map(cell => cell.textContent);
    const controls = element('div', 'rb-controls');
    const legend = element('div', 'rb-legend');
    const plot = element('div', 'rb-plot');
    const replay = element('button', 'rb-replay',label('重播','Replay'));
    const original = chart.querySelector('a');
    original.replaceChildren(few ? label('查看含开放模型参照的原图','Original with open-model references') : label('查看原图','Original figure'));
    series.forEach(name => legend.append(element('span','',name)));
    const metrics = [label('任务成功率','Task success rate'), label('归一化得分','Normalized score')];
    const buttons = [];
    function play() {
      for (const bar of plot.querySelectorAll('.rb-fill')) {
        bar.getAnimations().forEach(animation => animation.cancel());
        const scale = horizontal ? 'scaleX' : 'scaleY';
        if (!reduced.matches) bar.animate([{transform:scale + '(0)'},{transform:scale + '(1)'}],
          {duration:750, delay:Number(bar.dataset.delay), easing:'cubic-bezier(.22,.75,.25,1)',fill:'backwards'});
      }
    }
    function render(metric) {

      const canvas = element('div','rb-canvas');
      if (horizontal) {
        canvas.append(element('strong', 'rb-metric-title', metrics[metric]));
        canvas.dataset.metric = String(metric);
      }
      plot.append(canvas);
      const axis = element('div','rb-axis');
      for (const value of [0,25,50,75,100]) {
        const tick = element('span','',value + '%');
        tick.style[horizontal ? 'left' : 'bottom'] = value + '%';
        axis.append(tick);
      }
      canvas.append(axis);
      data.forEach(([name,...values], index) => {
        const group = element('div','rb-group');
        group.append(element('strong','rb-name',few ? name + label(' 条演示',' demos') : name));
        for (const s of (few ? [1,0] : [0,1])) {
          const value = values[metric * 2 + s];
          const row = element('div','rb-row rb-series-' + s);
          const fill = element('div','rb-fill');
          row.style.setProperty('--value',value);
          fill.dataset.delay = index * 65;
          row.append(fill, element('span','rb-value',value));
          row.setAttribute('aria-label',series[s] + ' ' + value);
          group.append(row);
        }
        canvas.append(group);
      });
    }
    if (few) controls.append(element('strong','',label('平均成功率','Mean success rate')));
    else metrics.forEach((name,i) => {
      const button = element('button','',name);
      button.setAttribute('aria-pressed', String(i === 0));
      button.onclick = () => {
        buttons.forEach((item, index) => item.setAttribute('aria-pressed', String(index === i)));
        if (horizontal) plot.dataset.metric = String(i);
        else { plot.replaceChildren(); render(i); }
        play();
      };
      buttons.push(button);
      controls.append(button);
    });
    replay.onclick = play;
    controls.append(replay);
    render(0);
    if (horizontal) { plot.dataset.metric = '0'; render(1); }
    chart.replaceChildren(controls, legend, plot, original);
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {play(); observer.disconnect();}
    }, {threshold:0.2});
    observer.observe(chart);
  }
})();
