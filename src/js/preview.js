// ---- Preview: the template at reading size, exactly as it will be added ----
const measureCtx = document.createElement('canvas').getContext('2d');
// A single row would shrink to nothing here, so chains are previewed from top to bottom.
function previewLayout(tpl) {
  if (tpl.nodes.some(n => n.y !== tpl.nodes[0].y)) return layTemplate(tpl);
  let y = 0;
  return tpl.nodes.map(n => {
    const id = 'tpl-' + n.slot,
      g = geom({ id, type: n.type, text: n.text, w: 430, x: 0, y: 0 });
    noteHeights.delete(id);
    const at = { ...n, w: 430, h: g.h, x: 0, y };
    y += g.h + 32;
    return at;
  });
}
function templatePicture(tpl) {
  const laid = previewLayout(tpl),
    by = new Map(laid.map(n => [n.slot, n])),
    b = boundsOf(laid, 16),
    s = svgEl('svg', {
      viewBox: [b.x, b.y, b.w, b.h].join(' '),
      role: 'img',
      'aria-label': 'Preview of ' + (tpl.title || tpl.name)
    });
  measureCtx.font = '15px Inter, sans-serif';
  for (const e of tpl.edges) {
    const A = by.get(e.from),
      B = by.get(e.to),
      others = laid.filter(n => n !== A && n !== B),
      r = flowing({ type: e.type, style: 'flow' }, A, B, others, null, 0),
      f = familyOf(e);
    s.append(
      svgEl('path', {
        d: r.d,
        fill: 'none',
        stroke: f[0],
        'stroke-width': 2.4,
        'stroke-dasharray': f[1] || 'none',
        'marker-end': 'url(#arrow)'
      })
    );
  }
  for (const n of laid) {
    const g = svgEl('g', {}),
      done = n.type === 'Conclusion';
    g.append(svgEl('rect', { x: n.x, y: n.y, width: n.w, height: n.h, rx: 12, class: done ? 'pvEnd' : 'pvCard' }));
    const icon = typeIcon(n.type, TYPES[n.type]);
    icon.removeAttribute('class');
    for (const [k, v] of Object.entries({ x: n.x + 14, y: n.y + 11, width: 15, height: 15 })) icon.setAttribute(k, v);
    const kind = svgEl('text', {
      x: n.x + 34,
      y: n.y + 23,
      'font-size': 12,
      'font-weight': 600,
      fill: TYPES[n.type],
      class: 'pvKind'
    });
    kind.textContent = n.type;
    g.append(icon, kind);
    wrapLines(n.text || promptFor(n, tpl.edges, n.slot) || '', n.w - 28, t => measureCtx.measureText(t).width).forEach(
      (line, i) => {
        const t = svgEl('text', { x: n.x + 14, y: n.y + 47 + i * 21.75, 'font-size': 15, class: n.text ? 'pvText' : 'pvAsk' });
        t.textContent = line;
        g.append(t);
      }
    );
    s.append(g);
  }
  return s;
}
function galActions(tpl) {
  if (keepOn())
    return [
      Object.assign(
        uiAction('Reshape my map', () => applyReshape(tpl)),
        { className: 'primary' }
      ),
      uiText('small', reshapeNote(reshaped(tpl)))
    ];
  return [
    Object.assign(
      uiAction('Use this template', () => pickTemplate(tpl)),
      { className: 'primary' }
    ),
    ...(exampleFor(tpl)
      ? [uiAction('Make it a puzzle', () => makePuzzle(pickTemplate(tpl)))]
      : [uiAction('Write it step by step', () => startWriter(pickTemplate(tpl)))])
  ];
}
function drawGalView(list) {
  const box = $('galView'),
    tpl = list.find(t => t.name === galPick) || list[0],
    ex = exampleFor(tpl),
    shown = withExample(tpl, ex),
    many = galMode === 'example' ? examplesFor(tpl.name) : [];
  const head = uiText('div', '', 'pvHead');
  head.append(
    uiText('h3', tpl.title),
    uiText('p', tpl.group === 'mine' ? tpl.when : 'Use this when ' + tpl.when[0].toLowerCase() + tpl.when.slice(1) + '.')
  );
  if (ex) {
    const p = uiText('p', 'Example: ' + ex.title, 'pvEx');
    if (many.length > 1)
      p.append(
        ' ',
        uiAction('Next example', () => {
          galEx++;
          drawGallery();
        })
      );
    head.append(p);
  } else if (galMode === 'example') head.append(uiText('p', 'No example for this one yet.', 'pvEx'));
  const pic = uiText('div', '', 'pvPic');
  const drawn = templatePicture(shown),
    [, , w, h] = drawn.getAttribute('viewBox').split(' ').map(Number);
  drawn.style.minWidth = Math.round(w * 0.52) + 'px';
  drawn.style.minHeight = Math.round(h * 0.52) + 'px';
  pic.tabIndex = 0;
  pic.setAttribute('role', 'group');
  pic.setAttribute('aria-label', 'Preview');
  pic.append(drawn);
  const row = uiText('div', '', 'pvActions');
  row.append(...galActions(tpl));
  const size = !ex && !keepOn() && sizeControl(tpl);
  if (size) row.append(size);
  if (tpl.title !== tpl.name && tpl.group !== 'mine') row.append(uiText('small', 'Also called ' + tpl.name.toLowerCase()));
  if (tpl.group === 'mine')
    row.append(
      Object.assign(
        uiAction('•••', e => {
          const m = mine.find(m => 'mine:' + m.id === tpl.name);
          mineMenu(m);
        }),
        { ariaLabel: 'Options for this template' }
      )
    );
  box.replaceChildren(head, pic, row);
}
