// Link signs: > supports, ^ backs up, | is needed for, ! contradicts, @ resolves, ~ leads to, = explains
const SIGNS = {
  '>': ['Supports'],
  '^': ['Subordinate support'],
  '|': ['Supports', 'Needed for'],
  '!': ['Contradicts'],
  '@': ['Resolves'],
  '~': ['Leads to'],
  '=': ['Explains']
};
function parseTemplate(t) {
  return {
    nodes: t[1].split(' ').map(s => {
      let [id, x, y] = s.split(',');
      return { id, x: +x, y: +y };
    }),
    edges: t[2].split(' ').map(s => {
      let [, a, op, b] = s.match(/^(\w+)([>^|!@~=])(\w+)$/);
      return { a, b, op };
    })
  };
}
function templateKind(id, links = [], name = '') {
  if (id === 'K' || id === 'Alt') return 'Conclusion';
  if (id === 'and' || id === 'or') return 'Junction';
  if (/^Condition/.test(id)) return 'Condition';
  if (/^Counter|^Challenge/.test(id)) return 'Counterargument';
  if (/^Gap/.test(id)) return 'Gap';
  if (/^Mechanism/.test(id)) return 'Mechanism';
  if (/^Resolution|^Reconciliation/.test(id)) return 'Resolution';
  if (name === 'Parallel mechanisms' && ['A2', 'B1', 'C1'].includes(id)) return 'Mechanism';
  // A starting point is a premise. Anything built on something else is a claim.
  return links.some(l => l.b === id && l.op !== '!') ? 'Claim' : 'Premise';
}
function templateOf(t) {
  if (!Array.isArray(t)) return t;
  const p = parseTemplate(t);
  return {
    name: t[0],
    nodes: p.nodes.map(n => ({ slot: n.id, x: n.x, y: n.y, type: templateKind(n.id, p.edges, t[0]), text: templateText(n.id) })),
    edges: p.edges.map(e => {
      const [type, label = ''] = e.b === 'and' ? ['Joint support'] : e.b === 'or' ? ['Sufficient pathway'] : SIGNS[e.op];
      return { from: e.a, to: e.b, type, label };
    })
  };
}
// Real sizes first, then positions, so longer texts never overlap.
function layTemplate(tpl) {
  const w = tpl.nodes.some(n => n.text.length > 44) ? 232 : 188,
    sized = tpl.nodes.map(n => {
      const id = 'tpl-' + n.slot,
        g = geom({ id, type: n.type, text: n.text, w, x: 0, y: 0 });
      noteHeights.delete(id);
      return { ...n, w, h: g.h };
    }),
    row = Math.max(140, Math.max(...sized.map(n => n.h)) + 38);
  return sized.map(n => ({ ...n, x: Math.round(n.x * (w + (w > 188 ? 84 : 64))), y: Math.round(n.y * row) }));
}
function templateText(id) {
  return { and: 'Together, these show…', or: 'Any one of these is enough' }[id] || '';
}
function insert(t) {
  finishEdit();
  const tpl = templateOf(t),
    laid = layTemplate(tpl);
  commit();
  const argument = argumentNames().length ? uniqueArgument(tpl.title || tpl.name) : undefined,
    map = {},
    x = nodes.length ? beside().x : 0;
  for (const n of laid) {
    const made = {
      id: uid(),
      argument,
      type: n.type,
      text: n.text,
      x: x + n.x,
      y: n.y,
      ...(n.w !== 188 ? { w: n.w } : {}),
      templateSlot: n.slot,
      template: tpl.name
    };
    map[n.slot] = made.id;
    nodes.push(made);
  }
  for (const e of tpl.edges) edges.push({ id: eid(), from: map[e.from], to: map[e.to], type: e.type, label: e.label || '' });
  selected = null;
  if ($('gallery').open) $('gallery').close();
  render();
  fit();
  after();
  return Object.values(map);
}
