// ---- Stretch: the same structure with more or fewer reasons or steps ----
const shapeChain = (name, op) => k => [
  name,
  [...Array(k)].map((_, i) => 'A' + (i + 1) + ',' + i + ',0').join(' ') + ' K,' + k + ',0',
  [...Array(k)].map((_, i) => 'A' + (i + 1) + op + (i + 1 === k ? 'K' : 'A' + (i + 2))).join(' ')
];
const shapeLines = (name, len, join) => k => {
  const L = 'ABCDEFGH',
    N = [],
    E = [];
  for (let r = 0; r < k; r++)
    for (let i = 1; i <= len; i++) {
      N.push(L[r] + i + ',' + (i - 1) + ',' + r);
      E.push(L[r] + i + '>' + (i < len ? L[r] + (i + 1) : join || 'K'));
    }
  const mid = (k - 1) / 2;
  if (join) {
    N.push(join + ',' + len + ',' + mid);
    E.push(join + '>K');
  }
  N.push('K,' + (len + (join ? 1 : 0)) + ',' + mid);
  return [name, N.join(' '), E.join(' ')];
};
const shapeFan = (name, tail) => k => {
  const mid = (k - 1) / 2,
    N = [...Array(k)].map((_, i) => 'R' + (i + 1) + ',0,' + i),
    E = [...Array(k)].map((_, i) => 'R' + (i + 1) + '>' + tail[0]);
  tail.forEach((s, i) => {
    N.push(s + ',' + (i + 1) + ',' + mid);
    if (i + 1 < tail.length) E.push(s + '>' + tail[i + 1]);
  });
  return [name, N.join(' '), E.join(' ')];
};
const STRETCH = {
  'Simple sequential': ['Steps', 2, 8, 4, shapeChain('Simple sequential', '>')],
  'Extended sequential': ['Steps', 2, 8, 6, shapeChain('Extended sequential', '>')],
  'Necessary-condition chain': ['Steps', 2, 8, 4, shapeChain('Necessary-condition chain', '|')],
  'Independent double support': ['Reasons', 2, 6, 2, shapeLines('Independent double support', 3)],
  'Independent triple support': ['Reasons', 2, 6, 3, shapeLines('Independent triple support', 2)],
  'Sufficient-pathway structure': ['Routes', 2, 6, 3, shapeLines('Sufficient-pathway structure', 2, 'or')],
  'Convergent support': ['Reasons', 2, 6, 3, shapeFan('Convergent support', ['M1', 'M2', 'K'])],
  'Joint support': ['Reasons', 2, 5, 2, shapeFan('Joint support', ['and', 'M1', 'M2', 'K'])],
  'Accumulative support': ['Reasons', 2, 8, 4, shapeFan('Accumulative support', ['M1', 'K'])]
};
let galSize = {};
function stretched(name) {
  const s = STRETCH[name],
    k = galSize[name];
  return s && k && k !== s[3] && !(galMode === 'example' && examplesFor(name).length) ? s[4](k) : T.find(t => t[0] === name);
}
function sizeControl(tpl) {
  const s = STRETCH[tpl.name];
  if (!s) return null;
  const k = galSize[tpl.name] || s[3],
    box = uiText('div', '', 'pvSize'),
    set = (d, label) => {
      const b = uiAction(d < 0 ? '−' : '+', () => {
        galSize[tpl.name] = k + d;
        drawGallery();
        document.querySelector('.pvSize button[aria-label="' + label + '"]:not(:disabled)')?.focus();
      });
      b.setAttribute('aria-label', label);
      b.disabled = k + d < s[1] || k + d > s[2];
      return b;
    };
  box.setAttribute('role', 'group');
  box.setAttribute('aria-label', s[0]);
  box.append(
    uiText('span', s[0]),
    set(-1, 'Fewer ' + s[0].toLowerCase()),
    uiText('b', String(k)),
    set(1, 'More ' + s[0].toLowerCase())
  );
  return box;
}
// The same idea on the canvas: open or close a gap in a chain that is already there.
function addStep(n) {
  const e = edges.find(e => e.from === n.id),
    to = nodes.find(x => x.id === e.to),
    a = geom(n),
    b = geom(to),
    across = Math.abs(b.x - a.x) >= Math.abs(b.y - a.y),
    dir = across ? (b.x >= a.x ? 1 : -1) : b.y >= a.y ? 1 : -1,
    gap = across ? a.w + 64 : 150;
  finishEdit();
  commit();
  for (const id of reach(to.id, edges, 'down')) {
    if (id === n.id) continue;
    const x = nodes.find(x => x.id === id);
    if (!x.locked) {
      if (across) x.x += dir * gap;
      else x.y += dir * gap;
    }
  }
  const spot = freePoint(across ? { x: b.x, y: a.y } : { x: a.x, y: b.y }, 188, 86),
    made = { id: uid(), argument: n.argument, type: 'Claim', text: '', ...spot };
  nodes.push(made);
  const start = e.start,
    end = e.end;
  edges.push({ id: eid(), from: made.id, to: e.to, type: e.type, label: e.label || '', ...(end ? { end } : {}) });
  e.to = made.id;
  delete e.end;
  delete e.bends;
  delete e.shift;
  if (start) e.start = start;
  select(made.id);
  render();
  after();
  edit(made.id);
}
function canClose(n) {
  return edges.some(e => e.from === n.id) && edges.some(e => e.to === n.id && e.type !== 'Contradicts');
}
function closeStep(n) {
  finishEdit();
  commit();
  const out = edges.filter(e => e.from === n.id),
    into = edges.filter(e => e.to === n.id);
  edges = edges.filter(e => e.from !== n.id && e.to !== n.id);
  for (const i of into)
    for (const o of out)
      if (i.from !== o.to && !edges.some(e => e.from === i.from && e.to === o.to))
        edges.push({ id: eid(), from: i.from, to: o.to, type: i.type, label: i.label || '' });
  nodes = nodes.filter(x => x !== n);
  pruneGroups();
  select(null);
  render();
  after();
  notifyChange('Step removed · the chain is joined again');
}
