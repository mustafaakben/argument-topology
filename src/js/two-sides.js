// ---- Two sides: reasons on the left, objections on the right, the point in the middle ----
let sideView = null;
const opposing = e => ['Contradicts', 'Qualifies'].includes(e.type);
function splitSides(ids) {
  const inside = new Set(ids),
    { level } = noteLevels(),
    links = parentLinks().filter(l => inside.has(l.child) && inside.has(l.parent)),
    linked = new Set(links.flatMap(l => [l.child, l.parent]));
  const side = new Map(),
    under = new Map(),
    spine = ids.filter(id => linked.has(id) && level.get(id) === 0),
    loose = ids.filter(id => !linked.has(id));
  spine.forEach(id => side.set(id, 'middle'));
  const queue = [...spine],
    objections = new Set();
  for (let i = 0; i < queue.length; i++)
    for (const { child, parent, e } of links) {
      if (parent !== queue[i] || side.has(child)) continue;
      const from = side.get(parent),
        to = from === 'right' || opposing(e) ? 'right' : 'left';
      side.set(child, to);
      if (to === 'right' && from !== 'right') objections.add(child);
      under.set(child, from === to ? parent : null);
      queue.push(child);
    }
  ids.forEach(id => {
    if (!side.has(id) && !loose.includes(id)) loose.push(id);
  });
  const open = [...objections].filter(
    id =>
      !edges.some(e => e.to === id && ['Resolves', 'Contradicts', 'Qualifies'].includes(e.type)) &&
      !edges.some(e => e.from === id && nodes.find(n => n.id === e.to)?.type === 'Resolution')
  );
  return { side, under, spine, loose, objections, open };
}
function sidePositions(items, links) {
  const byId = new Map(items.map(n => [n.id, n])),
    type = id => nodes.find(n => n.id === id).type,
    s = splitSides(items.map(n => n.id)),
    gap = 34,
    out = [],
    kids = new Map(items.map(n => [n.id, []]));
  for (const [c, p] of s.under) if (p) kids.get(p).push(c);
  const byY = (a, b) => byId.get(a).y - byId.get(b).y,
    size = id => {
      const k = kids.get(id);
      return Math.max(byId.get(id).h, k.reduce((t, c) => t + size(c), 0) + Math.max(0, k.length - 1) * gap);
    };
  const midW = Math.max(0, ...s.spine.map(id => byId.get(id).w)),
    stack = (ids, place) => {
      const total = ids.reduce((t, id) => t + size(id), 0) + Math.max(0, ids.length - 1) * gap;
      let y = -total / 2;
      for (const id of ids) {
        place(id, y);
        y += size(id) + gap;
      }
    };
  const middle = [...s.spine].sort((a, b) => (type(a) === 'Conclusion') - (type(b) === 'Conclusion') || byY(a, b)),
    mh = middle.reduce((t, id) => t + byId.get(id).h, 0) + Math.max(0, middle.length - 1) * 84;
  let my = -mh / 2;
  for (const id of middle) {
    const n = byId.get(id);
    out.push({ id, x: -n.w / 2, y: my });
    my += n.h + 84;
  }
  for (const dir of ['left', 'right']) {
    const set = [...s.side].filter(([, v]) => v === dir).map(([id]) => id),
      w = Math.max(0, ...set.map(id => byId.get(id).w));
    const place = (id, top, k = 0) => {
      const n = byId.get(id),
        block = size(id),
        near = midW / 2 + 120 + k * (w + 100);
      out.push({ id, x: dir === 'left' ? -near - n.w : near, y: top + (block - n.h) / 2 });
      const list = [...kids.get(id)].sort(byY),
        inner = list.reduce((t, c) => t + size(c), 0) + Math.max(0, list.length - 1) * gap;
      let y = top + (block - inner) / 2;
      for (const c of list) {
        place(c, y, k + 1);
        y += size(c) + gap;
      }
    };
    stack(set.filter(id => !s.under.get(id)).sort(byY), place);
  }
  const bottom = Math.max(0, ...out.map(p => p.y + byId.get(p.id).h)) + 90,
    width = s.loose.reduce((t, id) => t + byId.get(id).w + 40, -40);
  let x = -width / 2;
  for (const id of s.loose) {
    out.push({ id, x, y: bottom });
    x += byId.get(id).w + 40;
  }
  return out.map(p => ({ ...p, x: Math.round(p.x), y: Math.round(p.y) }));
}
function extraBoxes() {
  return [...document.querySelectorAll('.sideHead')].map(h => ({
    x: h.offsetLeft - h.offsetWidth / 2,
    y: h.offsetTop,
    w: h.offsetWidth,
    h: h.offsetHeight
  }));
}
function drawSides(layer) {
  document.querySelectorAll('#notes .s-open').forEach(el => {
    el.classList.remove('s-open');
    delete el.querySelector('.kind').dataset.s;
  });
  if (!sideView) return;
  const pool = (sideView.scope === null ? nodes : nodes.filter(n => (n.argument || '') === sideView.scope)).filter(
    n => !collapsedGroup(n.id)
  );
  if (pool.length < 2) {
    sideView = null;
    return;
  }
  const s = splitSides(pool.map(n => n.id));
  if (!s.spine.length) return;
  const box = ids => boundsOf(ids.map(id => geom(pool.find(n => n.id === id)))),
    mid = box(s.spine),
    left = [...s.side].filter(([, v]) => v === 'left').map(([id]) => id),
    right = [...s.side].filter(([, v]) => v === 'right').map(([id]) => id);
  const top = Math.min(...pool.map(n => n.y)) - 54,
    heading = (cls, x, parts) => {
      const h = uiText('div', '', 'sideHead ' + cls);
      h.style.cssText = 'left:' + x + 'px;top:' + top + 'px';
      h.append(...parts);
      layer.append(h);
    };
  const L = left.length ? box(left) : { x: mid.x - 330, w: 210 },
    R = right.length ? box(right) : { x: mid.x + mid.w + 120, w: 210 };
  heading('for', L.x + L.w / 2, [uiText('strong', 'For'), uiText('span', left.length ? String(left.length) : 'none yet')]);
  const chips = [uiText('strong', 'Against'), uiText('span', s.objections.size ? String(s.objections.size) : 'none yet')];
  if (s.open.length) chips.push(uiText('em', s.open.length + ' unanswered'));
  if (!s.objections.size)
    chips.push(
      uiAction('Add one', () => {
        const target = s.spine.find(id => pool.find(n => n.id === id).type === 'Claim') || s.spine[0];
        addFor(target, 'Counterargument', 'Contradicts', true);
      })
    );
  heading('against', R.x + R.w / 2, chips);
  for (const id of s.open) {
    const el = $(id);
    if (el) {
      el.classList.add('s-open');
      el.querySelector('.kind').dataset.s = 'no reply yet';
    }
  }
}
