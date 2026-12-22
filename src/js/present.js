// Presentation: notes appear in reasoning order on the canvas itself.
let pres = null,
  glide = 0;
function buildOrder(ids) {
  const left = new Set(ids),
    out = [],
    byId = new Map(nodes.map(n => [n.id, n]));
  // An objection comes after the idea it challenges, so opposing links count in reverse.
  const needs = edges.map(e => (['oppose', 'limit'].includes(REL_INFO[e.type]?.[0]) ? [e.to, e.from] : [e.from, e.to]));
  const rank = id => {
    const n = byId.get(id);
    return [n.type === 'Conclusion' ? 1 : 0, n.x, n.y];
  };
  while (left.size) {
    const blocked = new Set(needs.filter(([a, b]) => a !== b && left.has(a) && left.has(b)).map(([, b]) => b));
    const pool = [...left].filter(id => !blocked.has(id));
    const next = (pool.length ? pool : [...left]).sort((a, b) => {
      const p = rank(a),
        q = rank(b);
      return p[0] - q[0] || p[1] - q[1] || p[2] - q[2];
    })[0];
    left.delete(next);
    out.push(next);
  }
  return out;
}
function startPresent(id = null, scope = null) {
  endWriter();
  if (!nodes.length) {
    status('Add a note first, then present.');
    return;
  }
  endWhatIf();
  setDepth(2, false);
  finishEdit();
  hideMenu();
  stopZoom();
  morph?.();
  if (connecting) endConnect();
  setHand(false);
  dismissNotice();
  tick('present');
  const pool = id ? [...reach(id, edges, 'up')] : (scope ? membersOf(scope) : nodes).map(n => n.id);
  const collapsed = groups.filter(g => g.collapsed);
  collapsed.forEach(g => (g.collapsed = false));
  focusRoot = null;
  hoverEdge = null;
  select(null);
  pres = {
    order: buildOrder(pool).flatMap(id => {
      const n = nodes.find(n => n.id === id);
      return n.answer && !n.text.trim() ? [id, id] : [id];
    }),
    i: 0,
    view: { ...view },
    collapsed
  };
  document.body.classList.add('presenting');
  $('presenter').hidden = false;
  render();
  showPresent();
}
function endPresent() {
  if (!pres) return;
  cancelAnimationFrame(glide);
  pres.collapsed.forEach(g => (g.collapsed = true));
  view = pres.view;
  pres = null;
  document.body.classList.remove('presenting');
  $('presenter').hidden = true;
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  document.querySelectorAll('.p-off,.p-past').forEach(el => el.classList.remove('p-off', 'p-past'));
  render();
  canvas.focus({ preventScroll: true });
}
function presentState() {
  const whole = pres.i >= pres.order.length,
    shown = new Set(whole ? pres.order : pres.order.slice(0, pres.i + 1)),
    id = whole ? null : pres.order[pres.i];
  const links = whole ? [] : edges.filter(e => (e.from === id && shown.has(e.to)) || (e.to === id && shown.has(e.from)));
  return { whole, shown, id, links, lit: new Set(whole ? pres.order : [id, ...links.flatMap(e => [e.from, e.to])]) };
}
function paintPresent() {
  const s = presentState();
  for (const n of nodes) {
    const c = $(n.id)?.classList;
    c?.toggle('p-off', !s.shown.has(n.id));
    c?.toggle('p-past', s.shown.has(n.id) && !s.lit.has(n.id));
  }
  for (const e of edges) {
    const p = paths.get(e.id);
    if (!p?.ink) continue;
    const o = !(s.shown.has(e.from) && s.shown.has(e.to)) ? 0 : s.whole || s.links.includes(e) ? 1 : 0.22;
    for (const el of [p.ink, ...(p.tags || [])]) el.setAttribute('opacity', o);
  }
  canvas.classList.toggle('wholeMap', s.whole);
}
function glideTo(rects, limit) {
  const b = boundsOf(rects),
    W = canvas.clientWidth,
    H = canvas.clientHeight - 110,
    z = Math.max(0.1, Math.min(limit, (W - 140) / b.w, (H - 90) / b.h)),
    goal = { z, x: W / 2 - (b.x + b.w / 2) * z, y: H / 2 + 20 - (b.y + b.h / 2) * z },
    from = { ...view },
    t0 = performance.now();
  cancelAnimationFrame(glide);
  if (!prefs.motion || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    view = goal;
    transform();
    return;
  }
  const step = t => {
    const u = Math.max(0, Math.min(1, (t - t0) / 480)),
      k = u * u * (3 - 2 * u);
    view = { x: from.x + (goal.x - from.x) * k, y: from.y + (goal.y - from.y) * k, z: from.z + (goal.z - from.z) * k };
    transform();
    if (u < 1 && (pres || writer)) glide = requestAnimationFrame(step);
  };
  glide = requestAnimationFrame(step);
}
function showPresent() {
  paintGaps();
  const s = presentState(),
    byId = new Map(nodes.map(n => [n.id, n])),
    text = $('presText');
  text.replaceChildren();
  if (s.whole)
    text.append(uiText('strong', 'The whole argument'), uiText('span', s.shown.size + (s.shown.size === 1 ? ' note' : ' notes')));
  else {
    const n = byId.get(s.id),
      tag = uiText('strong', '');
    tag.append(typeIcon(n.type), n.type);
    tag.style.color = TYPES[n.type];
    text.append(tag);
    const e = s.links[0];
    if (e) {
      const other = byId.get(e.from === s.id ? e.to : e.from),
        rel = (e.label || e.type).toLowerCase();
      text.append(
        uiText(
          'span',
          e.from === s.id
            ? rel + ' the ' + other.type.toLowerCase()
            : 'the ' +
                other.type.toLowerCase() +
                ' ' +
                rel +
                ' this' +
                (s.links.length > 1 ? ' · ' + s.links.length + ' links' : '')
        )
      );
    } else text.append(uiText('span', ABOUT[n.type].toLowerCase()));
    if (isGap(n) && !revealedGap(n)) text.append(uiText('em', 'discuss, then reveal'));
  }
  const total = pres.order.length + 1,
    dots = $('presDots');
  dots.replaceChildren();
  if (total <= 24) for (let i = 0; i < total; i++) dots.append(uiText('i', '', i === pres.i ? 'on' : i < pres.i ? 'past' : ''));
  $('presCount').textContent = pres.i + 1 + ' / ' + total;
  $('presPrev').disabled = !pres.i;
  $('presNext').disabled = pres.i === total - 1;
  paintPresent();
  glideTo(nodes.filter(n => s.lit.has(n.id)).map(geom), s.whole ? 1.2 : 1.65);
}
function stepPresent(d) {
  const i = Math.max(0, Math.min(pres.order.length, pres.i + d));
  if (i !== pres.i) {
    pres.i = i;
    showPresent();
  }
}
$('presPrev').onclick = e => {
  stepPresent(-1);
  e.currentTarget.blur();
};
$('presNext').onclick = e => {
  stepPresent(1);
  e.currentTarget.blur();
};
$('presExit').onclick = endPresent;
