function reach(id, links, dir, once = false) {
  let seen = new Set([id]),
    queue = [id];
  for (let i = 0; i < queue.length; i++) {
    let v = queue[i];
    for (let e of links) {
      let next = dir === 'up' ? (e.to === v ? e.from : null) : e.from === v ? e.to : null;
      if (next && !seen.has(next)) {
        seen.add(next);
        queue.push(next);
      }
    }
    if (once) break;
  }
  return seen;
}
function highlight() {
  let f = edges.find(e => e.id === hoverEdge),
    root = nodes.some(n => n.id === focusRoot) ? focusRoot : null;
  let keep = new Set(),
    active = !!(f || root);
  if (active) {
    if (f || focusMode !== 'down') for (let id of reach(f ? f.from : root, edges, 'up', !f && focusMode === 'near')) keep.add(id);
    if (f || focusMode !== 'up') for (let id of reach(f ? f.to : root, edges, 'down', !f && focusMode === 'near')) keep.add(id);
  }
  for (let n of nodes) $(n.id)?.classList.toggle('dim', active && !keep.has(n.id));
  for (let g of groups) $('proxy-' + g.id)?.classList.toggle('dim', active && !g.members.some(id => keep.has(id)));
  for (let e of edges) {
    let path = paths.get(e.id);
    if (!path?.ink) continue;
    let on = keep.has(e.from) && keep.has(e.to);
    for (let el of [path.ink, ...(path.tags || [])]) el.setAttribute('opacity', active && !on ? 0.12 : 1);
    path.ink.setAttribute('stroke', path.color);
  }
  $('unfocus').hidden = !root;
  if (pres) paintPresent();
  else if (whatIf) paintWhatIf();
  else {
    paintDepth();
    if (cmp) paintCompare();
    paintPuzzle();
  }
}
function focusOn(id, m) {
  focusRoot = id;
  focusMode = m;
  hoverEdge = null;
  highlight();
}
$('unfocus').onclick = () => focusOn(null, 'all');
function popup(ev, items) {
  const r = ev.currentTarget.getBoundingClientRect();
  showMenu(r.left, r.bottom + 4, items);
}
function focusMenu(ev, n) {
  popup(ev, [
    ['Immediate connections', () => focusOn(n.id, 'near')],
    ['Upstream premises', () => focusOn(n.id, 'up')],
    ['Downstream claims', () => focusOn(n.id, 'down')],
    ['Entire pathway', () => focusOn(n.id, 'all')],
    ['Exit focus', () => focusOn(null, 'all')]
  ]);
}
function paintNote(el, n) {
  el.setAttribute('data-summary', n.text || 'Untitled');
  el.setAttribute('data-role', n.type);
  if (n.fill) {
    el.style.background = n.fill;
    el.style.color = '#23242a';
  }
  if (n.border) el.style.borderColor = n.border;
  let body = el.querySelector('.body');
  if (n.size) body.style.fontSize = n.size + 'px';
  if (n.bold) body.style.fontWeight = '650';
  if (n.serif) body.style.fontFamily = 'Georgia,serif';
  if (n.locked) el.className += ' locked';
  if (n.answer) el.classList.add('gap');
  if (n.quote && reading) {
    const q = uiText('button', '“ ”', 'quoteMark');
    q.title = 'Show in the reading';
    q.setAttribute('aria-label', 'Show in the reading');
    q.onpointerdown = e => {
      if (!locked()) e.stopPropagation();
    };
    q.onclick = e => {
      if (locked()) return;
      e.stopPropagation();
      select(n.id);
      toggleReading(true);
    };
    el.querySelector('.kind').append(q);
  }
}
function appearance(n) {
  $('fillColor').value = n.fill || '#ffffff';
  $('lineColor').value = n.border || TYPES[n.type];
  $('fontSize').value = n.size || 15;
  $('boldNote').checked = !!n.bold;
  $('serifNote').checked = !!n.serif;
  function apply(reset) {
    commit();
    for (let v of selectedNodes()) {
      for (let k of ['fill', 'border', 'size', 'bold', 'serif']) delete v[k];
      if (!reset)
        Object.assign(v, {
          fill: $('fillColor').value,
          border: $('lineColor').value,
          size: +$('fontSize').value,
          bold: $('boldNote').checked,
          serif: $('serifNote').checked
        });
      noteHeights.delete(v.id);
    }
    $('appearance').close();
    render();
    after();
  }
  $('paint').onclick = () => apply(false);
  $('unpaint').onclick = () => apply(true);
  $('appearance').showModal();
}
function extraFields(n) {
  let o = {};
  if (typeof n.argument === 'string' && n.argument.trim()) o.argument = n.argument.trim().slice(0, 100);
  for (let k of ['fill', 'border']) if (/^#[a-f0-9]{6}$/i.test(n[k])) o[k] = n[k];
  for (let k of ['locked', 'bold', 'serif']) if (n[k]) o[k] = true;
  if (typeof n.quote === 'string' && n.quote.trim()) o.quote = n.quote.slice(0, 4000);
  if (typeof n.answer === 'string' && n.answer.trim()) o.answer = n.answer.slice(0, 4000);
  if (Number.isFinite(n.size)) o.size = Math.min(24, Math.max(11, n.size));
  return o;
}
function pinSelection() {
  let list = selectedNodes(),
    lock = list.some(n => !n.locked);
  commit();
  list.forEach(n => (n.locked = lock));
  render();
  after();
  status(lock ? 'Position pinned.' : 'Position unlocked.');
}
function freePoint(p, w, h, ignore) {
  let q = { ...p, w, h },
    boxes = nodes.filter(n => n.id !== ignore).map(n => padRect(geom(n), 14));
  for (let i = 0; i <= boxes.length; i++) {
    let hit = boxes.find(r => overlap(r, q));
    if (!hit) break;
    q.y = hit.y + hit.h + 1;
  }
  return { x: Math.round(q.x), y: Math.round(q.y) };
}
function linked(id, p, side, link = true) {
  finishEdit();
  if (depth < 2) setDepth(2, false);
  let parent = nodes.find(n => n.id === id);
  if (!parent) return;
  commit();
  const role = link ? SIDE_ROLE[side || 'left'] : null;
  let r = geom(parent),
    pos = p ? { x: p.x - 94, y: p.y - 37 } : link ? { x: r.x - 188 - 88, y: r.y } : { x: r.x, y: r.y + r.h + 42 };
  let n = { id: uid(), argument: parent.argument, text: '', type: role ? role[0] : parent.type, ...freePoint(pos, 188, 86) };
  nodes.push(n);
  if (role) {
    edges.push({
      id: eid(),
      from: role[2] ? n.id : id,
      to: role[2] ? id : n.id,
      type: role[1],
      label: '',
      ...(side ? { [role[2] ? 'end' : 'start']: side } : {})
    });
    tick('add');
  } else {
    const like = edges.find(e => e.from === id);
    if (like) edges.push({ id: eid(), from: n.id, to: like.to, type: like.type, label: '' });
  }
  connecting = false;
  source = null;
  fan = false;
  canvas.classList.remove('connect');
  focusRoot = null;
  select(n.id);
  render();
  after();
  let x = n.x * view.z + view.x,
    y = n.y * view.z + view.y;
  if (x < 0 || x + 190 * view.z > canvas.clientWidth || y < 0 || y + 110 * view.z > canvas.clientHeight) focusNote(n.id);
  edit(n.id);
}
function splitLine(e, n) {
  const dest = e.to,
    side = e.end;
  e.to = n.id;
  delete e.bends;
  delete e.shift;
  delete e.end;
  edges.push({ id: eid(), from: n.id, to: dest, type: 'Supports', label: '', ...(side ? { end: side } : {}) });
  let r = geom(n);
  Object.assign(n, freePoint(r, r.w, r.h, n.id));
  status('Inserted note. The new outgoing link is Supports.');
}
let dropLine = null;
function dragTarget(n, p) {
  dropLine = null;
  let best = 12 / view.z;
  for (let e of edges) {
    if (e.from === n.id || e.to === n.id) continue;
    let path = paths.get(e.id);
    if (!path || path.proxy) continue;
    for (let i = 0; i <= 60; i++) {
      let d = dist(path.route(i / 60), p);
      if (d < best) {
        dropLine = e;
        best = d;
      }
    }
  }
}
function placePinned(items, pos) {
  let fixed = new Set(nodes.filter(n => n.locked).map(n => n.id)),
    used = items.filter(n => fixed.has(n.id)).map(n => padRect(n, 16));
  let byId = new Map(items.map(n => [n.id, n]));
  return pos.map(p => {
    let n = byId.get(p.id);
    if (fixed.has(n.id)) return { id: n.id, x: n.x, y: n.y };
    if (!fixed.size) return p;
    let r = { ...n, ...p };
    for (let i = 0; i <= used.length; i++) {
      let hit = used.find(b => overlap(r, b));
      if (!hit) break;
      r.y = hit.y + hit.h + 16;
    }
    used.push(padRect(r, 16));
    return { id: n.id, x: r.x, y: r.y };
  });
}
function animateLayout(items, positions, scope = null) {
  let dest = new Map(placePinned(items, positions).map(p => [p.id, p])),
    start = nodes.filter(n => dest.has(n.id)).map(n => [n, n.x, n.y, dest.get(n.id)]);
  function frame(k) {
    for (let [n, x, y, p] of start) {
      n.x = x + (p.x - x) * k;
      n.y = y + (p.y - y) * k;
      let el = $(n.id);
      if (el) {
        el.style.left = n.x + 'px';
        el.style.top = n.y + 'px';
      }
    }
  }
  const finish = () => {
    morph = null;
    frame(1);
    render();
    fitArgument(scope);
    after();
    notifyChange('Layout applied');
  };
  if (!prefs.motion || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || !window.requestAnimationFrame) {
    finish();
    return;
  }
  let t0 = performance.now();
  morph = finish;
  function step(t) {
    if (morph !== finish) return;
    let u = Math.min(1, (t - t0) / 450);
    if (u >= 1) {
      finish();
      return;
    }
    frame(u * u * (3 - 2 * u));
    renderGroups();
    drawEdges();
    drawMinimap();
    requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}
let zoomGoal = 1,
  anchorX = 0,
  anchorY = 0,
  lastFrame = null;
function stopZoom() {
  if (!wheelFrame) return;
  cancelAnimationFrame(wheelFrame);
  wheelFrame = 0;
  lastFrame = null;
  persist();
}
function smoothZoom(delta, x, y, wheel = true) {
  if (!delta) return;
  anchorX = x;
  anchorY = y;
  // Only carry momentum forward while the direction stays the same.
  let pending = wheelFrame ? Math.log(zoomGoal / view.z) : 0;
  if (pending * delta < 0) pending = 0;
  let distance = pending + delta;
  if (wheel) {
    const limit = 0.08 * prefs.zoomSpeed;
    distance = Math.max(-limit, Math.min(limit, distance));
  }
  zoomGoal = Math.max(0.1, Math.min(2.5, view.z * Math.exp(distance)));
  if (!wheelFrame) wheelFrame = requestAnimationFrame(zoomStep);
}
function zoomStep(time) {
  const dt = lastFrame === null ? 16 : Math.max(1, Math.min(32, time - lastFrame));
  lastFrame = time;
  const remaining = Math.log(zoomGoal / view.z),
    done = Math.abs(remaining) < 0.0006;
  zoomAt(done ? zoomGoal / view.z : Math.exp(remaining * (1 - Math.exp(-dt / 72))), anchorX, anchorY);
  if (done) {
    wheelFrame = 0;
    lastFrame = null;
    persist();
  } else wheelFrame = requestAnimationFrame(zoomStep);
}
function wheelZoom(e) {
  if (e.target.closest?.('textarea') && !e.ctrlKey && !e.metaKey) return;
  e.preventDefault();
  if (panStop || pinch) return;
  const modified = e.ctrlKey || e.metaKey;
  if (!modified && (Math.abs(e.deltaX) > 0 || e.shiftKey || (e.deltaMode === 0 && Math.abs(e.deltaY) < 45))) {
    stopZoom();
    view.x -= e.deltaX || (e.shiftKey ? e.deltaY : 0);
    if (!e.shiftKey) view.y -= e.deltaY;
    transform();
    persist();
    return;
  }
  const pixels = e.deltaY * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? 100 : 1);
  const speed = modified && e.deltaMode === 0 && Math.abs(pixels) < 20 ? 0.0018 : 0.0004;
  smoothZoom(prefs.zoomSpeed * Math.max(-0.04, Math.min(0.04, -pixels * speed)), e.clientX, e.clientY);
}
function measureMove(n) {
  let a = geom(n),
    best = Infinity,
    txt = '';
  for (let other of nodes) {
    if (selection.has(other.id) || collapsedGroup(other.id)) continue;
    let b = geom(other),
      dx = Math.max(0, a.x - b.x - b.w, b.x - a.x - a.w),
      dy = Math.max(0, a.y - b.y - b.h, b.y - a.y - a.h),
      d = Math.hypot(dx, dy);
    if (d < best) {
      best = d;
      txt = Math.round(dx) + ' px horizontal · ' + Math.round(dy) + ' px vertical';
    }
  }
  status(dropLine ? 'Release to insert into arrow' : txt);
}
const touches = new Map();
let hold = 0,
  held = false;
function touchPoint(e) {
  return { x: e.clientX, y: e.clientY };
}
function pair() {
  let [a, b] = [...touches.values()];
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.max(1, dist(a, b)) };
}
canvas.addEventListener(
  'pointerdown',
  e => {
    if (e.pointerType !== 'touch' || e.target.closest('textarea,input')) return;
    touches.set(e.pointerId, touchPoint(e));
    clearTimeout(hold);
    if (touches.size >= 2) {
      panStop?.();
      gesture?.();
      pinch = { ...pair(), z: view.z };
      pinch.world = point(pinch.x, pinch.y);
      e.stopPropagation();
      return;
    }
    if (handMode || space) return;
    held = false;
    let el = e.target.closest('#notes .note'),
      o = touchPoint(e);
    hold = setTimeout(() => {
      if (touches.size !== 1) return;
      held = true;
      gesture?.();
      if (el) {
        let n = nodes.find(n => n.id === el.id);
        if (n) {
          select(n.id);
          noteMenu(e, n);
        }
      } else canvas.oncontextmenu(e);
    }, 550);
  },
  true
);
canvas.addEventListener(
  'pointerdown',
  e => {
    stopZoom();
    if (pinch || e.target.closest('textarea,input') || !(e.button === 1 || (e.button === 0 && (handMode || space)))) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    hideMenu();
    startPan(e);
  },
  true
);
for (const type of ['click', 'dblclick', 'auxclick'])
  canvas.addEventListener(
    type,
    e => {
      if ((handMode || space || e.button === 1) && !e.target.closest('textarea,input')) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    },
    true
  );
window.addEventListener(
  'pointermove',
  e => {
    let old = touches.get(e.pointerId);
    if (!old) return;
    if (dist(old, touchPoint(e)) > 5) clearTimeout(hold);
    if (!pinch) {
      if (held) e.stopImmediatePropagation();
      return;
    }
    touches.set(e.pointerId, touchPoint(e));
    e.stopImmediatePropagation();
    if (touches.size < 2) return;
    let p = pair();
    view.z = Math.max(0.1, Math.min(2.5, pinch.z * Math.pow(p.d / pinch.d, 0.55 * prefs.zoomSpeed)));
    view.x = p.x - canvas.getBoundingClientRect().left - pinch.world.x * view.z;
    view.y = p.y - canvas.getBoundingClientRect().top - pinch.world.y * view.z;
    transform();
  },
  true
);
for (let type of ['pointerup', 'pointercancel'])
  window.addEventListener(
    type,
    e => {
      if (!touches.delete(e.pointerId)) return;
      clearTimeout(hold);
      if (!touches.size) {
        pinch = null;
        held = false;
        persist();
      }
    },
    true
  );
window.addEventListener('resize', () => {
  transform();
  drawEdges();
});
for (let type of ['pointerdown', 'keydown'])
  document.addEventListener(
    type,
    () => {
      if (morph) morph();
    },
    true
  );
const icons = {
  More: 'M4 12h.7M11.65 12h.7M19.3 12h.7',
  Walkthrough: 'M5 3L20 12 5 21Z',
  Edit: 'M4 20l5-1L21 7l-4-4L5 15zM14 6l4 4',
  Connect: 'M3 18L21 6M13 5h8v8',
  Branch: 'M3 12h6q4 0 4-4t4-4h4m-12 8q4 0 4 4t4 4h4',
  Duplicate: 'M8 8h12v12H8zM16 5V3H3v13h2',
  Delete: 'M4 6h16M9 3h6M6 6l1 15h10l1-15M10 10v7m4-7v7',
  Focus: 'M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5M8 12a4 4 0 1 0 8 0a4 4 0 1 0-8 0',
  Appearance: 'M3 20h18M6 16L12 3l6 13M8 12h8',
  Pin: 'M8 4h8l-1 7 4 4H5l4-4zM12 15v7',
  Unpin: 'M4 4l16 16M12 15v7M9 4h7l-1 7M5 15h9',
  Reverse: 'M3 8h18l-4-4M21 16H3l4 4',
  Label: 'M4 7V4h16v3M12 4v16m-4 0h8',
  Bend: 'M3 18h5V6h13M17 2l4 4-4 4',
  Reset: 'M4 4v6h6M4 10a9 9 0 1 1 2 8'
};
function iconButton(b, name) {
  if (!icons[name]) {
    b.textContent = name;
    return;
  }
  b.title = name;
  b.setAttribute('aria-label', name);
  let s = svgEl('svg', { viewBox: '0 0 24 24' });
  s.append(svgEl('path', { d: icons[name] }));
  b.append(s);
}
