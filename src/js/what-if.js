// ---- What if: knock an idea out and see what depended on it. Nothing in the map is changed. ----
let whatIf = null;
function locked() {
  return !!(pres || whatIf);
}
const CARRIES = ['Supports', 'Leads to', 'Causes', 'Explains', 'Sufficient pathway', 'Subordinate support'];
function consequences(out) {
  const down = new Set(out),
    into = new Map(nodes.map(n => [n.id, { alone: [], joint: [], needs: [] }]));
  for (const e of edges) {
    if (e.type === 'Joint support') into.get(e.to).joint.push(e.from);
    else if (e.type === 'Requires') into.get(e.from).needs.push(e.to);
    else if (CARRIES.includes(e.type)) into.get(e.to).alone.push(e.from);
  }
  // Joint reasons count as one: lose any of them and that whole line of support is gone.
  const left = id => {
    const s = into.get(id);
    return s.alone.filter(x => !down.has(x)).length + (s.joint.length && s.joint.every(x => !down.has(x)) ? 1 : 0);
  };
  const total = id => {
    const s = into.get(id);
    return s.alone.length + (s.joint.length ? 1 : 0);
  };
  for (let changed = true; changed;) {
    changed = false;
    for (const n of nodes)
      if (!down.has(n.id) && (into.get(n.id).needs.some(x => down.has(x)) || (total(n.id) && !left(n.id)))) {
        down.add(n.id);
        changed = true;
      }
  }
  const fallen = new Set([...down].filter(id => !out.has(id))),
    weaker = new Map();
  for (const n of nodes)
    if (!down.has(n.id) && left(n.id) < total(n.id)) weaker.set(n.id, left(n.id) + ' of ' + total(n.id) + ' left');
  const reopened = new Set(
    edges
      .filter(
        e =>
          e.type === 'Resolves' &&
          down.has(e.from) &&
          !down.has(e.to) &&
          !edges.some(o => o.type === 'Resolves' && o.to === e.to && !down.has(o.from))
      )
      .map(e => e.to)
  );
  return { down, fallen, weaker, reopened };
}
function startWhatIf(id = null) {
  endWriter();
  if (nodes.length < 2) {
    status('Add and connect a few notes first.');
    return;
  }
  if (whatIf) {
    if (id) knock(id);
    return;
  }
  setDepth(2, false);
  finishEdit();
  hideMenu();
  stopZoom();
  morph?.();
  if (connecting) endConnect();
  setHand(false);
  dismissNotice();
  focusRoot = null;
  hoverEdge = null;
  toggleReview(false);
  select(null);
  const collapsed = groups.filter(g => g.collapsed);
  collapsed.forEach(g => (g.collapsed = false));
  whatIf = { out: new Set(id ? [id] : []), collapsed };
  document.body.classList.add('testing');
  $('whatBar').hidden = false;
  $('whatif').classList.add('active');
  render();
  canvas.focus({ preventScroll: true });
}
function endWhatIf() {
  if (!whatIf) return;
  whatIf.collapsed.forEach(g => (g.collapsed = true));
  whatIf = null;
  document.body.classList.remove('testing');
  $('whatBar').hidden = true;
  $('whatif').classList.remove('active');
  render();
}
function knock(id) {
  whatIf.out.has(id) ? whatIf.out.delete(id) : whatIf.out.add(id);
  highlight();
}
function paintWhatIf() {
  const s = consequences(whatIf.out),
    count = s.fallen.size;
  for (const n of nodes) {
    const el = $(n.id);
    if (!el) continue;
    const out = whatIf.out.has(n.id),
      fall = s.fallen.has(n.id),
      weak = s.weaker.get(n.id),
      open = s.reopened.has(n.id);
    el.classList.toggle('w-out', out);
    el.classList.toggle('w-fall', fall);
    el.classList.toggle('w-weak', !!weak || open);
    el.querySelector('.kind').dataset.w = out ? 'knocked out' : fall ? 'falls' : open ? 'unanswered again' : weak || '';
  }
  for (const e of edges) {
    const p = paths.get(e.id);
    if (!p?.ink) continue;
    const lost = s.down.has(e.from) || (e.type === 'Requires' && s.down.has(e.to));
    for (const el of [p.ink, ...(p.tags || [])]) el.setAttribute('opacity', lost ? 0.18 : 1);
  }
  const end = nodes.find(n => n.type === 'Conclusion'),
    plural = (n, a, b) => n + ' ' + (n === 1 ? a : b);
  $('whatText').textContent = !whatIf.out.size
    ? 'Click any idea to knock it out'
    : (end && s.fallen.has(end.id) ? 'The conclusion falls. ' : '') +
      (count ? plural(count, 'idea falls', 'ideas fall') + ' with it' : 'Nothing else falls') +
      (s.weaker.size ? ' · ' + plural(s.weaker.size, 'idea is weaker', 'ideas are weaker') + ' but still standing' : '') +
      (s.reopened.size ? ' · an objection is open again' : '');
  $('whatReset').hidden = !whatIf.out.size;
}
function weakPoint() {
  const ends = new Set(nodes.filter(n => n.type === 'Conclusion').map(n => n.id));
  let best = null;
  for (const n of nodes) {
    if (ends.has(n.id)) continue;
    const f = consequences(new Set([n.id])).fallen,
      score = f.size + ([...f].some(id => ends.has(id)) ? 1000 : 0);
    if (f.size && (!best || score > best.score)) best = { id: n.id, score };
  }
  return best?.id || null;
}
$('whatif').onclick = () => (whatIf ? endWhatIf() : startWhatIf());
$('whatDone').onclick = endWhatIf;
$('whatReset').onclick = () => {
  whatIf.out.clear();
  highlight();
};
$('whatWeak').onclick = () => {
  const id = weakPoint();
  whatIf.out.clear();
  if (id) whatIf.out.add(id);
  highlight();
  if (!id) $('whatText').textContent = 'No single idea brings another one down.';
};
// Using any other toolbar button leaves the test first.
for (const type of ['pointerdown', 'click'])
  $('top').addEventListener(
    type,
    e => {
      if (whatIf && !e.target.closest('#whatif')) endWhatIf();
    },
    true
  );
