function matchesFilter(n, filter) {
  let q = String(filter.q || '')
    .trim()
    .toLowerCase();
  return (!filter.type || n.type === filter.type) && (!q || n.text.toLowerCase().includes(q) || n.type.toLowerCase().includes(q));
}
function applyVisualFilter() {
  let active = !!(filterState.q.trim() || filterState.type);
  for (let n of nodes) {
    let el = $(n.id);
    if (!el) continue;
    let match = matchesFilter(n, filterState);
    el.classList.toggle('filtered-out', active && !match);
    el.classList.toggle('search-match', active && match);
  }
  for (let g of groups)
    if (g.collapsed) {
      let el = $('proxy-' + g.id);
      if (el)
        el.classList.toggle(
          'filtered-out',
          active && !nodes.some(n => g.members.includes(n.id) && matchesFilter(n, filterState))
        );
    }
}
function focusNote(id) {
  if (folded.has(id)) setDepth(2, false);
  stopZoom();
  let n = nodes.find(n => n.id === id);
  if (!n) return;
  let g = collapsedGroup(id);
  if (g) {
    commit();
    g.collapsed = false;
    render();
    after();
  }
  select(id);
  let r = geom(n);
  view.z = Math.max(0.8, view.z);
  view.x = canvas.clientWidth / 2 - (r.x + r.w / 2) * view.z;
  view.y = canvas.clientHeight / 2 - (r.y + r.h / 2) * view.z;
  transform();
  persist();
}
function renderFind() {
  const f = { q: $('findQuery').value, type: $('findType').value },
    list = $('findResults');
  list.replaceChildren();
  let matches = nodes.filter(n => matchesFilter(n, f));
  let count = document.createElement('div');
  count.className = 'label';
  count.textContent = matches.length + ' matching notes';
  list.append(count);
  for (const n of matches.slice(0, 200)) {
    let b = document.createElement('button'),
      kind = document.createElement('small');
    kind.style.color = TYPES[n.type];
    kind.textContent = n.type + ' · ';
    b.append(kind, document.createTextNode((n.text || '(blank note)').slice(0, 160)));
    b.onclick = () => {
      $('findDialog').close();
      focusNote(n.id);
    };
    list.append(b);
  }
}
function openFind() {
  finishEdit();
  $('findQuery').value = filterState.q;
  $('findType').value = filterState.type;
  renderFind();
  $('findDialog').showModal();
  $('findQuery').focus();
}
function clearFilter() {
  filterState = { q: '', type: '' };
  $('findQuery').value = '';
  $('findType').value = '';
  applyVisualFilter();
  renderFind();
  status('Filter cleared.');
}
$('findQuery').oninput = renderFind;
$('findType').onchange = renderFind;
$('clearFilter').onclick = clearFilter;
$('applyFilter').onclick = () => {
  filterState = { q: $('findQuery').value, type: $('findType').value };
  applyVisualFilter();
  $('findDialog').close();
  status('Filter applied · ' + nodes.filter(n => matchesFilter(n, filterState)).length + ' matching notes.');
};
for (let t of Object.keys(TYPES)) {
  let o = document.createElement('option');
  o.value = t;
  o.textContent = t;
  $('findType').append(o);
}
function boundsOf(rects, pad = 0) {
  if (!rects.length) return { x: 0, y: 0, w: 500, h: 300 };
  let x = Math.min(...rects.map(r => r.x)) - pad,
    y = Math.min(...rects.map(r => r.y)) - pad;
  return {
    x,
    y,
    w: Math.max(1, Math.max(...rects.map(r => r.x + r.w)) + pad - x),
    h: Math.max(1, Math.max(...rects.map(r => r.y + r.h)) + pad - y)
  };
}
function drawMinimap() {
  if (!miniVisible) return;
  const s = $('miniSvg'),
    geo = visualGeometry();
  s.replaceChildren();
  const vp = { x: -view.x / view.z, y: -view.y / view.z, w: canvas.clientWidth / view.z, h: canvas.clientHeight / view.z },
    b = boundsOf([...geo.values(), vp], 35);
  s.setAttribute('viewBox', [b.x, b.y, b.w, b.h].join(' '));
  for (const e of visualEdges()) {
    let a = geo.get(e.from),
      c = geo.get(e.to);
    if (a && c)
      s.append(
        svgEl('line', {
          x1: a.x + a.w / 2,
          y1: a.y + a.h / 2,
          x2: c.x + c.w / 2,
          y2: c.y + c.h / 2,
          stroke: '#b8b5af',
          'stroke-width': Math.max(1, b.w / 300)
        })
      );
  }
  for (let [id, r] of geo) {
    let n = nodes.find(n => n.id === id);
    s.append(
      svgEl('rect', { x: r.x, y: r.y, width: r.w, height: r.h, rx: 5, fill: n ? TYPES[n.type] : '#8277dd', 'fill-opacity': 0.5 })
    );
  }
  s.append(
    svgEl('rect', {
      x: vp.x,
      y: vp.y,
      width: vp.w,
      height: vp.h,
      fill: '#8277dd',
      'fill-opacity': 0.07,
      stroke: '#7565b6',
      'stroke-width': Math.max(1, b.w / 180)
    })
  );
}
function toggleMinimap() {
  miniVisible = !miniVisible;
  $('minimap').hidden = !miniVisible;
  drawMinimap();
}
$('miniSvg').onpointerdown = e => {
  if (e.button !== 0) return;
  e.preventDefault();
  const s = $('miniSvg'),
    matrix = s.getScreenCTM()?.inverse();
  if (!matrix) return;
  let move = ev => {
    const p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(matrix);
    view.x = canvas.clientWidth / 2 - p.x * view.z;
    view.y = canvas.clientHeight / 2 - p.y * view.z;
    transform();
  };
  move(e);
  let stop = () => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', stop);
    window.removeEventListener('pointercancel', stop);
    persist();
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', stop);
  window.addEventListener('pointercancel', stop);
};
