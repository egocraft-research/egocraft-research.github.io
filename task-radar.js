(() => {
'use strict';
const root=document.getElementById('s4-evaluation'); if(!root)return;
const data=window.ROBOT_TASK_DATA, en=document.documentElement.lang.startsWith('en');
const tr=(zh,eng)=>en?eng:zh;
const dims=data.dimensions, tasks=data.tasks;
const title=d=>en?d.nameEn:d.name, short=d=>en?d.shortEn:d.short;
const text=(tag,cls,value)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(value!==undefined)e.textContent=value;return e;};
const node=(tag,attrs,content)=>{const e=document.createElementNS('http://www.w3.org/2000/svg',tag);Object.entries(attrs||{}).forEach(([k,v])=>e.setAttribute(k,v));if(content!==undefined)e.textContent=content;return e;};
let metric='rates';
const card=text('div','r-card');root.append(card);
const head=text('div','r-head');card.append(head);
head.append(text('div','r-kicker','100 TASKS / 6 CAPABILITY DIMENSIONS'),text('h4','',tr('真实操作任务 · 成功率评测','Real-world tasks · Success rates')),text('p','',tr('跟随与执行分别统计，同一任务可计入多个能力维度。空白结果保留为未测。','Following and execution are measured separately. Tasks may span several capability dimensions; unreported results remain blank.')));
const stats=text('div','r-stats');head.append(stats);
const summaryValues=[];
[tr('已测任务 / 总任务','Measured / total tasks'),tr('跟随成功率','Following success rate'),tr('执行成功率','Execution success rate')].forEach((s,i)=>{const item=text('div');const v=text('strong','',i===0?'100':'—');summaryValues.push(v);item.append(v,text('span','',s));stats.append(item);});
const toolbar=text('div','r-toolbar'),segments=text('div','r-segment'),scale=text('span','r-scale');
segments.setAttribute('role','group');segments.setAttribute('aria-label',tr('图表指标','Chart metric'));
const metricButtons=[];
[['rates',tr('成功率对比','Success rates')],['coverage',tr('覆盖数量','Coverage')],['score',tr('平均分','Mean score')]].forEach(([key,label])=>{const b=text('button','',label);b.type='button';b.dataset.metric=key;b.addEventListener('click',()=>{metric=key;renderChart();});segments.append(b);metricButtons.push(b);});
toolbar.append(segments,scale);card.append(toolbar);
const plot=text('div','r-plot'),svg=node('svg',{viewBox:'0 0 720 580',role:'img','aria-labelledby':'r-chart-title r-chart-desc'}),empty=text('div','r-empty',tr('尚未录入评测数据','Evaluation data pending'));plot.append(svg,empty);card.append(plot);
const legend=text('div','r-legend'),legendLabel=text('span'),followingLegend=text('span'),executionLegend=text('span');
legendLabel.append(text('i','r-dot'),document.createTextNode(tr('能力标签（可重叠）','Capability tags (overlapping)')));
followingLegend.append(text('i','r-dot'),document.createTextNode(tr('跟随成功率','Following success rate')));
executionLegend.append(text('i','r-dot r-execution'),document.createTextNode(tr('执行成功率','Execution success rate')));
const compareLabel=text('label'),compare=text('input');compare.type='checkbox';compare.checked=true;compare.addEventListener('change',renderChart);compareLabel.append(compare,document.createTextNode(tr('主分类对照（虚线）','Primary categories (dashed)')));legend.append(followingLegend,executionLegend,legendLabel,compareLabel);card.append(legend);
const dimensionGrid=text('div','r-dimensions');card.append(dimensionGrid);
const note=text('div','r-note',tr('每个轴统计带有该标签的独立任务数，任务在同一轴上只计一次。多标签总数可超过 100；覆盖数量不代表模型能力强弱。点击维度可查看对应任务。','Each axis counts unique tasks carrying that tag, once per axis. Tag counts can sum to more than 100; coverage does not measure model performance. Select a dimension to inspect its tasks.'));card.append(note);
const details=text('details'),summary=text('summary','',tr('查看全部 100 项任务与能力标签','Explore all 100 tasks and capability tags'));details.append(summary);root.append(details);
const filters=text('div','r-filters');details.append(filters);
const search=text('input');search.type='search';search.placeholder=tr('任务名称或序号','Task name or ID');search.id='r-search';
const primary=text('select'),tagSelect=text('select');primary.id='r-primary';tagSelect.id='r-tags';
[[search,tr('搜索任务','Search tasks')],[primary,tr('主分类（互斥）','Primary category')],[tagSelect,tr('能力标签（可重叠）','Capability tag')]].forEach(([control,label])=>{const l=text('label','',label);l.htmlFor=control.id;control.setAttribute('aria-label',label);l.append(control);filters.append(l);});
[[primary,tr('全部主分类','All primary categories')],[tagSelect,tr('全部能力标签','All capability tags')]].forEach(([select,label])=>{const all=text('option','',label);all.value='';select.append(all);dims.forEach(d=>{const option=text('option','',title(d));option.value=d.id;select.append(option);});select.addEventListener('change',()=>{renderTable();renderChart();});});
search.addEventListener('input',renderTable);
const tableMeta=text('div','r-table-meta'),matchCount=text('span'),reset=text('button','r-reset',tr('清除筛选','Clear filters'));reset.type='button';reset.addEventListener('click',()=>{search.value='';primary.value='';tagSelect.value='';renderTable();renderChart();});tableMeta.append(matchCount,reset);details.append(tableMeta);
const scroll=text('div','r-table-scroll'),table=text('table'),thead=text('thead'),hr=text('tr'),tbody=text('tbody');
[tr('序号','ID'),tr('任务 / 主分类','Task / primary category'),tr('能力标签','Capability tags'),tr('跟随','Following'),tr('执行','Execution')].forEach(s=>{const th=text('th','',s);th.scope='col';hr.append(th);});thead.append(hr);table.append(thead,tbody);scroll.append(table);details.append(scroll);
const method=text('p','r-method',tr('标注口径：保留原主分类标签，按任务中明确的操作要求补充标签；不因隐含的抓握动作给所有任务添加“抓取”。拿着工具搬运不等同于使用工具。标签由任务文字初步标注，可随评测协议调整。','Annotation policy: retain each original primary label and add tags for explicit task requirements. Implicit grasping is not tagged on every task, and carrying a tool is not tool use. These initial text-based annotations can be refined with the evaluation protocol.'));root.append(method);
function hasMetric(t,key){const value=t[key==='score'?'score':key];return typeof value==='number'&&Number.isFinite(value)&&value>=0&&value<=(key==='score'?10:100);}
function measured(list,key){return list.filter(t=>hasMetric(t,key));}
function metricValue(list,key){
 if(key==='coverage')return list.length;
 const valid=measured(list,key);
 return valid.length?valid.reduce((n,t)=>n+t[key],0)/valid.length:null;
}
function format(v,key){return v===null?'—':key==='coverage'?String(v):key==='score'?v.toFixed(2):v.toFixed(2)+'%';}
function choose(id){tagSelect.value=tagSelect.value===id?'':id;details.open=true;renderTable();renderChart();}
function renderChart(){
 metricButtons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.metric===metric)));
 const sets=dims.map(d=>tasks.filter(t=>t.tags.includes(d.id)));
 const key=metric==='rates'?'followingRate':metric;
 const values=sets.map(list=>metricValue(list,key)),execution=sets.map(list=>metricValue(list,'executionRate'));
 const primaryValues=dims.map(d=>tasks.filter(t=>t.primary===d.id).length);
 const max=metric==='coverage'?Math.max(10,Math.ceil(Math.max(...values,...primaryValues)/10)*10):metric==='score'?10:100;
 scale.textContent=metric==='coverage'?tr('单位：项 · 全部 100 项任务','Unit: tasks · All 100 tasks'):metric==='score'?tr('量程：0–10 分 · 待录入','Scale: 0–10 · Pending'):tr('量程：0–100% · 按任务等权平均','Scale: 0–100% · Equal task weighting');
 summaryValues[0].textContent=tasks.filter(t=>hasMetric(t,'followingRate')||hasMetric(t,'executionRate')).length+' / '+tasks.length;
 summaryValues[1].textContent=format(metricValue(tasks,'followingRate'),'followingRate');summaryValues[2].textContent=format(metricValue(tasks,'executionRate'),'executionRate');
 compareLabel.hidden=metric!=='coverage';followingLegend.hidden=executionLegend.hidden=metric!=='rates';legendLabel.hidden=metric==='rates';
 empty.hidden=values.some(v=>v!==null)||(metric==='rates'&&execution.some(v=>v!==null));
 note.textContent=metric==='coverage'?tr('每个轴统计带有该标签的独立任务数，任务在同一轴上只计一次。多标签总数可超过 100；覆盖数量不代表模型能力强弱。点击维度可查看对应任务。','Each axis counts unique tasks carrying that tag, once per axis. Tag counts can sum to more than 100; coverage does not measure performance. Select a dimension to inspect its tasks.'):metric==='rates'?tr('各维度按带有该标签且已测的任务等权平均。空白不参与平均，0% 参与统计；跟随与执行分别计算。整体按独立任务去重统计，不能直接平均六个维度。未提供各任务试验次数，因此这里不是按试验次数加权的总体成功率。','Each dimension averages reported per-task rates equally. Blanks are excluded; 0% is included. Following and execution are independent. Overall rates use unique tasks, not the mean of six axes. Trial counts were not supplied, so these are not trial-weighted rates.'):tr('尚未提供 0–10 分评分。成功率不转换为评分，空值不按零分计入。','No 0–10 scores have been supplied. Success rates are not converted into scores, and missing scores are not treated as zero.');
 svg.replaceChildren();svg.append(node('title',{id:'r-chart-title'},tr('六维任务雷达图','Six-dimensional task radar chart')),node('desc',{id:'r-chart-desc'},dims.map((d,i)=>title(d)+': '+(metric==='rates'?tr('跟随 ','Following '):'')+format(values[i],key)+(metric==='rates'?', '+tr('执行 ','Execution ')+format(execution[i],'executionRate'):'')).join('; ')));
 const cx=360,cy=270,r=178,point=(i,value)=>{const angle=-Math.PI/2+i*Math.PI/3;return [cx+Math.cos(angle)*r*value/max,cy+Math.sin(angle)*r*value/max];};
 const points=vs=>vs.map((v,i)=>point(i,v).join(',')).join(' ');
 for(let level=1;level<=4;level++){const v=max*level/4;svg.append(node('polygon',{points:points(dims.map(()=>v)),fill:'none',stroke:'#e6e8f1','stroke-width':1}));svg.append(node('text',{x:cx+8,y:cy-r*level/4-5,fill:'#858ba0','font-size':10},Number.isInteger(v)?v:v.toFixed(1)));}
 dims.forEach((d,i)=>{const p=point(i,max);svg.append(node('line',{x1:cx,y1:cy,x2:p[0],y2:p[1],stroke:'#e6e8f1'}));});
 if(metric==='coverage'&&compare.checked)svg.append(node('polygon',{points:points(primaryValues),fill:'#c4b3ed18',stroke:'#aa99cd','stroke-width':1.5,'stroke-dasharray':'5 5'}));
 const drawSeries=(series,color,fill,dash)=>{
  if(series.every(v=>v!==null))svg.append(node('polygon',{points:points(series),fill,stroke:color,'stroke-width':2.5,'stroke-linejoin':'round',...(dash?{'stroke-dasharray':dash}:{})}));
  series.forEach((v,i)=>{if(v!==null){const p=point(i,v);svg.append(node('circle',{cx:p[0],cy:p[1],r:4.5,fill:color,stroke:'#fff','stroke-width':2}));}});
 };
 drawSeries(values,'#4572e7','#4572e71c');
 if(metric==='rates')drawSeries(execution,'#9563c7','#9563c71a','6 4');
 const positions=[[360,25,'middle'],[550,153,'start'],[550,369,'start'],[360,476,'middle'],[170,369,'end'],[170,153,'end']];
 dims.forEach((d,i)=>{
  const [x,y,anchor]=positions[i];const g=node('g',{role:'button',tabindex:0,'aria-label':tr('筛选：','Filter: ')+title(d),style:'cursor:pointer'});
  const lines=en?d.axisEn:d.axis;
  lines.forEach((line,n)=>g.append(node('text',{x,y:y+n*17,'text-anchor':anchor,fill:'#303953','font-size':13,'font-weight':500},line)));
  const firstY=y+lines.length*17+4;
  g.append(node('text',{x,y:firstY,'text-anchor':anchor,fill:'#4572e7','font-size':12,'font-weight':600},(metric==='rates'?tr('跟随 ','Following '):'')+format(values[i],key)+(metric==='coverage'?tr(' 项',' tasks'):'')));
  if(metric==='rates')g.append(node('text',{x,y:firstY+17,'text-anchor':anchor,fill:'#9563c7','font-size':12,'font-weight':600},tr('执行 ','Execution ')+format(execution[i],'executionRate')));
  g.append(node('title',{},title(d)+' · '+format(values[i],key)+(metric==='rates'?' / '+format(execution[i],'executionRate'):'')));
  g.addEventListener('click',()=>choose(d.id));g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose(d.id);}});svg.append(g);
 });
 dimensionGrid.replaceChildren();dims.forEach((d,i)=>{
  const b=text('button','r-dimension');b.type='button';b.setAttribute('aria-pressed',String(tagSelect.value===d.id));b.title=en?d.descriptionEn:d.description;
  const info=text('span');info.append(text('b','',title(d)));
  const counts=metric==='coverage'?tr(`主分类 ${primaryValues[i]} 项 · 标签 ${sets[i].length} 项`,`Primary ${primaryValues[i]} · Tagged ${sets[i].length}`):metric==='rates'?tr(`跟随 ${measured(sets[i],'followingRate').length}/${sets[i].length} 项 · 执行 ${measured(sets[i],'executionRate').length}/${sets[i].length} 项`,`Following ${measured(sets[i],'followingRate').length}/${sets[i].length} · Execution ${measured(sets[i],'executionRate').length}/${sets[i].length}`):tr(`已录入 ${measured(sets[i],'score').length} / ${sets[i].length} 项`,`Recorded ${measured(sets[i],'score').length} / ${sets[i].length}`);
  info.append(text('small','',counts));b.append(info);
  if(metric==='rates'){const pair=text('span','r-rate-pair');pair.append(text('strong','',format(values[i],key)),text('strong','r-rate-execution',format(execution[i],'executionRate')));b.append(pair);}
  else b.append(text('strong','',format(values[i],key)));
  b.addEventListener('click',()=>choose(d.id));dimensionGrid.append(b);
 });
}
function renderTable(){
 const q=search.value.trim().toLocaleLowerCase();const matching=tasks.filter(t=>(!q||String(t.id)===q||t.name.toLocaleLowerCase().includes(q)||t.nameEn.toLocaleLowerCase().includes(q))&&(!primary.value||t.primary===primary.value)&&(!tagSelect.value||t.tags.includes(tagSelect.value)));
 matchCount.textContent=tr(`显示 ${matching.length} / 100 项 · 图表始终统计全部任务`,`Showing ${matching.length} / 100 tasks · Chart always covers all tasks`);tbody.replaceChildren();
 matching.forEach(t=>{const row=text('tr'),name=text('td','',en?t.nameEn:t.name);name.append(text('small','r-primary',tr('主分类：','Primary: ')+title(dims.find(d=>d.id===t.primary))));const tags=text('td');t.tags.forEach(id=>{const d=dims.find(d=>d.id===id),b=text('button','r-chip',short(d));b.type='button';b.title=title(d);b.addEventListener('click',()=>choose(id));tags.append(b);});row.append(text('td','',String(t.id).padStart(2,'0')),name,tags,text('td','r-following-cell',format(t.followingRate,'followingRate')),text('td','r-execution-cell',format(t.executionRate,'executionRate')));tbody.append(row);});
 if(!matching.length){const row=text('tr'),cell=text('td','r-zero',tr('没有符合条件的任务。','No tasks match these filters.'));cell.colSpan=5;row.append(cell);tbody.append(row);}
}
renderTable();renderChart();
})();

(() => {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');


  const english = document.documentElement.lang.startsWith('en');
  const modelNames = [english ? 'All' : '全部', 'S4', 'S5 30k', 'S5 12k'];
  const selectionViews = [];
  function selectModel(index) {
    selectionViews.forEach(update => update(index));
  }

  for (const chart of document.querySelectorAll('.model-radars .metric-panel svg')) {
    const axes = chart.querySelector('line');
    if (!axes) continue;
    const cx = axes.x1.baseVal.value;
    const cy = axes.y1.baseVal.value;
    const layers = [];
    for (const polygon of chart.querySelectorAll('polygon[fill-opacity]')) {
      const layer = document.createElementNS(chart.namespaceURI, 'g');
      polygon.before(layer);
      layer.append(polygon);
      while (layer.nextElementSibling?.localName === 'circle') {
        layer.append(layer.nextElementSibling);
      }
      layers.push(layer);
    }
    let frame = 0;
    let started = false;
    function draw(scale, layer) {
      layer.setAttribute('transform', 'translate(' + cx + ' ' + cy + ') scale(' + scale + ') translate(' + (-cx) + ' ' + (-cy) + ')');
    }
    function reset() {
      cancelAnimationFrame(frame);
      started = false;
      layers.forEach(layer => draw(0, layer));
    }
    function play() {
      reset();
      started = true;
      const start = performance.now();
      function advance(now) {
        layers.forEach((layer, index) => {
          const t = Math.min(1, Math.max(0, (now - start - index * 160) / 1550));
          draw(t * t * (3 - 2 * t), layer);
        });
        if (now - start < 1550 + (layers.length - 1) * 160) frame = requestAnimationFrame(advance);
        else layers.forEach(layer => layer.removeAttribute('transform'));
      }
      frame = requestAnimationFrame(advance);
    }
    const replay = document.createElement('button');
    replay.type = 'button';
    replay.className = 'radar-replay';
    replay.textContent = document.documentElement.lang.startsWith('en') ? '↻  Replay animation' : '↻  重播动画';
    const controls = document.createElement('div');
    controls.className = 'radar-controls';
    const group = document.createElement('div');
    group.className = 'model-picker';
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', english ? 'Highlight model' : '高亮模型');
    const buttons = modelNames.map((label, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.style.setProperty('--accent', index ? layers[index - 1].firstElementChild.getAttribute('stroke') : '#443879');
      button.setAttribute('aria-pressed', String(index === 0));
      button.addEventListener('click', () => selectModel(index));
      group.append(button);
      return button;
    });
    selectionViews.push(selected => {
      buttons.forEach((button, index) => button.setAttribute('aria-pressed', String(index === selected)));
      layers.forEach((layer, index) => {
        const active = selected === index + 1;
        layer.style.opacity = selected && !active ? '0.18' : '1';
        layer.firstElementChild.style.strokeWidth = active ? '4.8' : '';
      });
    });
    controls.append(group, replay);
    chart.before(controls);
    replay.addEventListener('click', play);

    if (!('IntersectionObserver' in window)) continue;
    const center = document.createElementNS(chart.namespaceURI, 'circle');
    center.setAttribute('cx', cx);
    center.setAttribute('cy', cy);
    center.setAttribute('r', 2);
    center.setAttribute('opacity', 0);
    center.setAttribute('pointer-events', 'none');
    chart.append(center);
    const observer = new IntersectionObserver(entries => {
      const visible = entries[entries.length - 1].isIntersecting;
      if (reducedMotion.matches) return;
      if (!visible) reset();
      else if (!started) play();
    }, {rootMargin: '-72px 0px -12% 0px'});
    observer.observe(center);
    // A link opened in a background tab should play when the reader sees it.
    document.addEventListener('visibilitychange', () => {
      if (document.hidden || reducedMotion.matches) return;
      const rect = center.getBoundingClientRect();
      if (rect.width && rect.top >= 72 && rect.bottom <= innerHeight) play();
    });
    reducedMotion.addEventListener('change', () => {
      cancelAnimationFrame(frame);
      layers.forEach(layer => layer.removeAttribute('transform'));
      started = false;
    });
  }
})();
