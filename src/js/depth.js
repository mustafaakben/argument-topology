// ---- Depth: fold the map to its gist. A view only; positions and content never change. ----
const DEPTH_FROM = 5;
let depth = 2,
  folded = new Set(),
  opened = new Set();
// child → parent in the reasoning. "A requires B" means B sits underneath A.
function parentLinks() {
  return edges.map(e => (e.type === 'Requires' ? { child: e.to, parent: e.from, e } : { child: e.from, parent: e.to, e }));
}
function noteLevels() {
  const links = parentLinks(),
    byId = new Map(nodes.map(n => [n.id, n])),
    kids = new Map(nodes.map(n => [n.id, []])),
    up = new Set();
  for (const l of links) {
    kids.get(l.parent).push(l);
    up.add(l.child);
  }
  const level = new Map(),
    parent = new Map(),
    spread = start => {
      let queue = [...start];
      start.forEach(id => level.set(id, 0));
      while (queue.length) {
        queue.sort((a, b) => level.get(a) - level.get(b));
        const id = queue.shift();
        for (const { child, e } of kids.get(id)) {
          const free = byId.get(id).type === 'Conclusion' && byId.get(child).type === 'Claim' && REL_INFO[e.type]?.[0] === 'flow',
            next = level.get(id) + (free ? 0 : 1);
          if (!level.has(child) || next < level.get(child)) {
            level.set(child, next);
            parent.set(child, id);
            queue.push(child);
          }
        }
      }
    };
  const tops = nodes.filter(n => !up.has(n.id) || n.type === 'Conclusion').map(n => n.id);
  if (tops.length) spread(tops);
  for (const n of [...nodes].sort((a, b) => (b.type === 'Claim') - (a.type === 'Claim'))) if (!level.has(n.id)) spread([n.id]);
  return { level, parent };
}
function computeFold() {
  folded = new Set();
  const { level, parent } = noteLevels();
  if (depth > 1) return parent;
  const order = [...nodes].sort((a, b) => level.get(a.id) - level.get(b.id)),
    seen = new Set();
  // A parent can share its child's level, so walk up rather than trust the order alone.
  const shown = id =>
    level.get(id) <= depth || (!seen.has(id) && (seen.add(id), opened.has(parent.get(id)) && shown(parent.get(id))));
  for (const n of order) {
    seen.clear();
    if (!shown(n.id)) folded.add(n.id);
  }
  return parent;
}
function paintDepth() {
  const show = nodes.length >= DEPTH_FROM;
  $('depth').hidden = $('depthSep').hidden = !show;
  if (!show && depth < 2) {
    depth = 2;
    opened.clear();
  }
  document.querySelectorAll('#depth button').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.depth === depth)));
  document.querySelectorAll('.foldCount').forEach(b => b.remove());
  document.body.classList.toggle('folding', depth < 2);
  const parent = computeFold(),
    hidden = new Map();
  for (const id of folded) {
    let p = parent.get(id),
      i = 0;
    while (p && folded.has(p) && i++ < nodes.length) p = parent.get(p);
    if (p) hidden.set(p, (hidden.get(p) || 0) + 1);
    const el = $(id);
    if (!el) continue;
    const from = nodes.find(n => n.id === id),
      to = nodes.find(n => n.id === p);
    el.style.setProperty('--fx', (to ? (to.x - from.x) * 0.55 : 0) + 'px');
    el.style.setProperty('--fy', (to ? (to.y - from.y) * 0.55 : 0) + 'px');
  }
  for (const n of nodes) {
    const el = $(n.id);
    if (!el) continue;
    el.classList.toggle('folded', folded.has(n.id));
    if (folded.has(n.id)) el.setAttribute('aria-hidden', 'true');
    else el.removeAttribute('aria-hidden');
    if (hidden.has(n.id)) {
      const count = hidden.get(n.id),
        b = uiAction('+' + count, e => {
          e.stopPropagation();
          opened.add(n.id);
          highlight();
          fit();
        });
      b.className = 'foldCount';
      b.title = 'Show ' + count + ' more underneath';
      b.setAttribute('aria-label', b.title);
      b.onpointerdown = e => e.stopPropagation();
      b.ondblclick = e => e.stopPropagation();
      el.append(b);
    }
  }
  for (const g of groups)
    if (g.collapsed)
      $('proxy-' + g.id)?.classList.toggle(
        'folded',
        g.members.every(id => folded.has(id))
      );
  if (depth < 2)
    for (const e of edges) {
      const p = paths.get(e.id);
      if (!p?.ink) continue;
      const off = folded.has(e.from) || folded.has(e.to);
      if (off) for (const el of [p.ink, p.ink.previousSibling, ...(p.tags || [])]) el.setAttribute('visibility', 'hidden');
    }
}
function setDepth(d, move = true) {
  if (locked() || (d === depth && !opened.size)) return;
  finishEdit();
  const before = depth;
  depth = d;
  opened.clear();
  drawEdges();
  if (selection.size) setSelection([...selection], selected);
  if (move) {
    hidePeek();
    fit();
  }
  if (before !== d) $('announce').textContent = ['Showing the gist', 'Showing main reasons', 'Showing everything'][d];
}
document.querySelectorAll('#depth button').forEach(b => (b.onclick = () => setDepth(+b.dataset.depth)));
