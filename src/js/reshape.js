// ---- Change the structure, keep the words ----
let wantKeep = false,
  reshapeScope = null;
function reshapePool() {
  const names = new Set(nodes.map(n => n.argument || ''));
  const scope = reshapeScope ?? (names.size === 1 ? [...names][0] : null);
  return scope === null ? [] : nodes.filter(n => (n.argument || '') === scope && n.text.trim());
}
function keepOn() {
  return wantKeep && reshapePool().length > 1;
}
function openReshape(scope = null) {
  if (scope === null && new Set(nodes.map(n => n.argument || '')).size > 1) {
    const n = nodes.find(n => n.id === selected);
    if (n) scope = n.argument || '';
    else {
      status('Select a note in the argument you want to reshape.');
      return;
    }
  }
  openGallery(true, scope);
}
function drawKeep() {
  const can = reshapePool().length > 1;
  $('galKeep').hidden = !can;
  $('keepWords').checked = can && wantKeep;
  if (keepOn()) $('galMode').hidden = true;
}
$('keepWords').onchange = () => {
  wantKeep = $('keepWords').checked;
  drawGallery();
  $('keepWords').focus();
};
// Match by role first (conclusion, objection, reply…), then by reasoning order. Nothing is dropped: extra notes join as extra support.
function reshaped(tpl) {
  const pool = reshapePool(),
    n = pool.length;
  let base = tpl;
  const s = STRETCH[tpl.name];
  if (s) {
    let best = null;
    for (let k = s[1]; k <= s[2]; k++) {
      const t = templateOf(s[4](k)),
        gap = t.nodes.filter(x => x.type !== 'Junction').length - n;
      if (!best || Math.abs(gap) < Math.abs(best.gap) || (Math.abs(gap) === Math.abs(best.gap) && gap > best.gap))
        best = { gap, t };
    }
    base = { ...tpl, ...best.t };
  }
  const order = buildOrder(pool.map(n => n.id)).map(id => pool.find(n => n.id === id)),
    left = new Set(order),
    put = new Map(),
    slots = base.nodes.filter(n => n.type !== 'Junction'),
    take = (slot, note) => {
      put.set(slot.slot, note);
      left.delete(note);
    };
  for (const role of ['Conclusion', 'Counterargument', 'Resolution', 'Gap', 'Mechanism', 'Condition'])
    for (const slot of slots.filter(s => s.type === role)) {
      const note = [...left].find(n => n.type === role);
      if (note) take(slot, note);
    }
  const by = new Map(slots.map(s => [s.slot, s])),
    depthOf = new Map(),
    deep = id => {
      if (depthOf.has(id)) return depthOf.get(id);
      depthOf.set(id, 0);
      const d = Math.max(
        0,
        ...base.edges.filter(e => e.to === id && e.type !== 'Contradicts' && e.type !== 'Resolves').map(e => deep(e.from) + 1)
      );
      depthOf.set(id, d);
      return d;
    };
  const end = slots.find(s => s.type === 'Conclusion');
  if (end && !put.has(end.slot)) {
    const last = [...left].reverse().find(n => !['Evidence', 'Counterargument', 'Question'].includes(n.type));
    if (last) take(end, last);
  }
  const open = slots
    .filter(s => !put.has(s.slot) && ['Premise', 'Claim', 'Mechanism'].includes(s.type))
    .sort((a, b) => deep(a.slot) - deep(b.slot) || a.y - b.y);
  const starts = ['Premise', 'Evidence', 'Note'],
    fits = (s, n) => (s.type === 'Premise' ? starts.includes(n.type) : !starts.includes(n.type));
  for (const pass of [fits, (s, n) => !['Counterargument', 'Resolution', 'Conclusion'].includes(n.type)])
    for (const slot of open) {
      if (put.has(slot.slot)) continue;
      const note = [...left].find(n => pass(slot, n));
      if (note) take(slot, note);
    }
  const extra = [...left],
    anchor =
      slots
        .filter(s => put.has(s.slot) && s.type !== 'Conclusion' && s.type !== 'Counterargument')
        .sort((a, b) => deep(b.slot) - deep(a.slot))[0] ||
      end ||
      slots[0],
    low = Math.max(...base.nodes.map(n => n.y)) + 1;
  const ns = base.nodes.map(s => {
      const note = put.get(s.slot);
      return note
        ? {
            ...s,
            text: note.text,
            type: ['Claim', 'Premise', 'Note'].includes(note.type) || s.type === 'Conclusion' ? s.type : note.type,
            from: note.id
          }
        : s;
    }),
    es = base.edges.map(e => ({ ...e }));
  const challenge = ns.find(s => s.type === 'Counterargument' && s.from);
  extra.forEach((note, i) => {
    const slot = 'X' + (i + 1),
      reply = note.type === 'Resolution' && challenge;
    ns.push({
      slot,
      x: i % 4,
      y: low + Math.floor(i / 4),
      type: note.type === 'Conclusion' ? 'Claim' : note.type,
      text: note.text,
      from: note.id
    });
    es.push({
      from: slot,
      to: reply ? challenge.slot : anchor.slot,
      type:
        {
          Counterargument: 'Contradicts',
          Question: 'Relates to',
          Condition: 'Qualifies',
          Resolution: reply ? 'Resolves' : 'Supports'
        }[note.type] || 'Supports',
      label: ''
    });
  });
  return {
    tpl: { ...base, title: tpl.title, group: tpl.group, when: tpl.when, nodes: ns, edges: es },
    used: n - extra.length,
    extra: extra.length,
    blank: ns.filter(s => !s.text.trim()).length
  };
}
function reshapeNote(r) {
  return (
    [
      r.blank ? r.blank + (r.blank === 1 ? ' place' : ' places') + ' to fill' : '',
      r.extra ? r.extra + (r.extra === 1 ? ' note' : ' notes') + ' added as extra support' : ''
    ]
      .filter(Boolean)
      .join(' · ') || 'Every note has a place'
  );
}
function applyReshape(tpl) {
  const { tpl: t } = reshaped(tpl),
    pool = reshapePool(),
    ids = new Set(pool.map(n => n.id)),
    arg = pool[0].argument,
    laid = layTemplate(t),
    origin = boundsOf(pool.map(geom)),
    map = {};
  checkpoint('Before changing the structure', 'automatic');
  commit();
  sideView = null;
  const blanks = new Set(
    nodes.filter(n => (n.argument || undefined) === (arg || undefined) && !n.text.trim() && !n.answer).map(n => n.id)
  );
  nodes = nodes.filter(n => !blanks.has(n.id));
  edges = edges.filter(e => !blanks.has(e.from) && !blanks.has(e.to) && !(ids.has(e.from) && ids.has(e.to)));
  for (const s of laid) {
    let n = nodes.find(n => n.id === s.from);
    if (!n) {
      n = { id: uid(), argument: arg, text: s.text };
      nodes.push(n);
    }
    Object.assign(n, { type: s.type, x: origin.x + s.x, y: origin.y + s.y, w: s.w, templateSlot: s.slot, template: t.name });
    delete n.h;
    delete n.locked;
    map[s.slot] = n.id;
  }
  for (const e of t.edges) edges.push({ id: eid(), from: map[e.from], to: map[e.to], type: e.type, label: e.label || '' });
  wantKeep = false;
  selected = null;
  $('gallery').close();
  pruneGroups();
  render();
  fitArgument(arg);
  after();
  notifyChange('Structure changed · your words are kept', [['Undo', undoAction]], 7000);
}
