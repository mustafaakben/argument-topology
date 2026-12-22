function wrapLines(text, maxWidth, measure) {
  let result = [];
  for (let line of String(text).split('\n')) {
    let current = '';
    for (let word of line.split(/\s+/)) {
      let chunks = [];
      while (measure(word) > maxWidth && word.length > 1) {
        let i = 1;
        while (i < word.length && measure(word.slice(0, i + 1)) <= maxWidth) i++;
        chunks.push(word.slice(0, i));
        word = word.slice(i);
      }
      chunks.push(word);
      for (let chunk of chunks) {
        let test = current ? current + ' ' + chunk : chunk;
        if (current && measure(test) > maxWidth) {
          result.push(current);
          current = chunk;
        } else current = test;
      }
    }
    result.push(current);
  }
  return result;
}
function exportSVG() {
  finishEdit();
  if (depth < 2) setDepth(2, false);
  focusOn(null, 'all');
  picked = null;
  if (!nodes.length) {
    status('Nothing to export.');
    return null;
  }
  drawEdges();
  const geo = visualGeometry(),
    rects = [...geo.values(), ...argumentNames().map(frameBox)];
  for (let g of groups)
    if (!g.collapsed) {
      let b = groupBounds(g);
      if (b) rects.push(b);
    }
  try {
    let bbox = $('edges').getBBox();
    if (bbox.width || bbox.height) rects.push({ x: bbox.x, y: bbox.y, w: bbox.width, h: bbox.height });
  } catch {}
  let b = boundsOf(rects, 36),
    root = svgEl('svg', { width: Math.ceil(b.w), height: Math.ceil(b.h), viewBox: [b.x, b.y, b.w, b.h].join(' ') });
  root.append(svgEl('rect', { x: b.x, y: b.y, width: b.w, height: b.h, fill: '#fafaf9' }));
  const title = svgEl('title', {});
  title.textContent = $('name').value;
  root.append(title);
  const textAt = (parent, text, x, y, attrs = {}) => {
    let t = svgEl('text', { x, y, 'font-family': 'Arial, sans-serif', ...attrs });
    t.textContent = text;
    parent.append(t);
    return t;
  };
  for (const name of argumentNames()) {
    const r = frameBox(name);
    root.append(svgEl('rect', { x: r.x, y: r.y, width: r.w, height: r.h, rx: 16, fill: 'none', stroke: '#c6c1d9' }));
    textAt(root, name, r.x + 16, r.y + 24, { 'font-size': 14, fill: '#615888' });
  }
  for (let g of groups)
    if (!g.collapsed) {
      let r = groupBounds(g);
      if (!r) continue;
      root.append(
        svgEl('rect', {
          x: r.x,
          y: r.y,
          width: r.w,
          height: r.h,
          rx: 12,
          fill: '#f5f2fb',
          stroke: '#b8acd9',
          'stroke-dasharray': '5 4'
        })
      );
      textAt(root, g.title, r.x + 10, r.y + 19, { 'font-size': 12, 'font-weight': 600, fill: '#6955a3' });
    }
  for (const child of $('edges').children) {
    if (child.getAttribute('stroke') === 'transparent') continue;
    let q = child.cloneNode(true);
    q.removeAttribute('class');
    q.removeAttribute('cursor');
    q.removeAttribute('pointer-events');
    if (q.tagName.toLowerCase() === 'defs') {
      const base = q.querySelector('marker');
      q.replaceChildren();
      for (const c of new Set(edges.map(e => familyOf(e)[0]))) {
        const m = base.cloneNode(true);
        m.id = 'arrow' + c.slice(1);
        m.firstChild.setAttribute('stroke', c);
        q.append(m);
      }
    }
    for (const k of ['marker-end', 'marker-start'])
      if (q.getAttribute(k)?.startsWith('url')) q.setAttribute(k, 'url(#arrow' + q.getAttribute('stroke').slice(1) + ')');
    root.append(q);
  }
  const ctx = document.createElement('canvas').getContext('2d');
  if (!ctx) return null;
  ctx.font = '14px Arial';
  for (let [id, r] of geo) {
    const group = groups.find(g => 'proxy-' + g.id === id),
      n = nodes.find(n => n.id === id),
      color = group ? '#7565b6' : TYPES[n?.type] || '#777';
    root.append(
      svgEl('rect', {
        x: r.x,
        y: r.y,
        width: r.w,
        height: r.h,
        rx: 8,
        fill: n?.fill || (n?.type === 'Conclusion' ? '#f4f1fd' : '#fff'),
        stroke: n?.border || (n?.type === 'Conclusion' ? '#c9bff0' : '#dadad6')
      })
    );
    if (n) {
      const g = typeIcon(n.type, color);
      g.removeAttribute('class');
      for (const [k, v] of Object.entries({ x: r.x + 13, y: r.y + 10, width: 15, height: 15 })) g.setAttribute(k, v);
      root.append(g);
    }
    textAt(root, group ? 'Group' : n.type, r.x + (group ? 14 : 33), r.y + 22, {
      'font-size': 12,
      'font-weight': 600,
      fill: color
    });
    let value = group
        ? group.title + ' · ' + group.members.length + ' notes'
        : n.text || (n.answer ? 'What goes here?' : promptFor(n) || ''),
      size = n?.size || 15,
      lines = [];
    for (;;) {
      ctx.font = (n?.bold ? 'bold ' : '') + size + 'px ' + (n?.serif ? 'Georgia' : 'Arial');
      lines = wrapLines(value, r.w - 26, t => ctx.measureText(t).width);
      if (lines.length * size * 1.36 <= r.h - 36 || size <= 4) break;
      size -= 0.5;
    }
    for (let i = 0; i < lines.length; i++)
      textAt(root, lines[i], r.x + 13, r.y + 30 + size + i * size * 1.36, {
        'font-size': size,
        fill: '#282a2d',
        'font-weight': n?.bold ? 650 : 400,
        'font-family': n?.serif ? 'Georgia,serif' : 'Arial,sans-serif'
      });
  }
  return { svg: new XMLSerializer().serializeToString(root), w: Math.ceil(b.w), h: Math.ceil(b.h) };
}
function saveBlob(blob, name) {
  let url = URL.createObjectURL(blob),
    a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function exportImage(format) {
  const image = exportSVG();
  if (!image) return;
  const name = ($('name').value.trim() || 'argument-canvas').replace(/[^a-z0-9_-]+/gi, '-').slice(0, 100);
  const blob = new Blob([image.svg], { type: 'image/svg+xml;charset=utf-8' });
  if (format === 'svg') {
    saveBlob(blob, name + '.svg');
    status('SVG exported.');
    return;
  }
  const url = URL.createObjectURL(blob),
    img = new Image();
  img.onload = () => {
    try {
      let scale = Math.min(2, 8192 / Math.max(image.w, image.h), Math.sqrt(32000000 / (image.w * image.h))),
        c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(image.w * scale));
      c.height = Math.max(1, Math.round(image.h * scale));
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      c.toBlob(p => {
        if (p) {
          saveBlob(p, name + '.png');
          status('PNG exported.');
        } else status('PNG export failed. Try SVG instead.');
      }, 'image/png');
    } catch {
      status('PNG export failed. Try SVG instead.');
    } finally {
      URL.revokeObjectURL(url);
    }
  };
  img.onerror = () => {
    URL.revokeObjectURL(url);
    status('PNG export failed. Try SVG instead.');
  };
  img.src = url;
}
$('groupSelected').onclick = () => makeGroup();
$('alignSelected').onclick = e => {
  let b = e.currentTarget.getBoundingClientRect();
  alignmentMenu(b.left, b.top - 235);
};
$('copySelected').onclick = copySubgraph;
$('deleteSelected').onclick = removeSelected;
