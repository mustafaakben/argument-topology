function render() {
  hidePeek();
  if (!edges.some(e => e.id === picked) || selected) picked = null;
  pruneGroups();
  normalizeSelection();
  let wrap = $('notes');
  wrap.replaceChildren();
  for (const n of nodes) {
    if (collapsedGroup(n.id)) continue;
    let el = document.createElement('div');
    el.id = n.id;
    el.className =
      'note' + (selection.has(n.id) ? ' selected' : '') + (n.id === source ? ' source' : '') + (n.text ? '' : ' blank');
    el.style.cssText = 'left:' + n.x + 'px;top:' + n.y + 'px;--accent:' + TYPES[n.type];
    el.setAttribute('role', 'group');
    el.setAttribute('aria-label', n.type + ': ' + (n.text || 'Empty note'));
    let kind = document.createElement('div');
    kind.className = 'kind';
    kind.append(typeIcon(n.type), n.type);
    if (known && !known.has(n.id)) el.classList.add('fresh');
    let body = document.createElement('div');
    body.className = 'body';
    body.textContent = n.text || (n.answer ? 'What goes here?' : promptFor(n) || 'Double-click to edit');
    el.append(kind, body);
    decorate(el, n);
    paintNote(el, n);
    el.onpointerdown = ev => nodeDown(ev, n, el);
    el.ondblclick = ev => {
      ev.stopPropagation();
      if (!connecting) edit(n.id);
    };
    el.oncontextmenu = ev => {
      ev.preventDefault();
      ev.stopPropagation();
      if (!selection.has(n.id)) select(n.id);
      selection.size > 1 ? multiMenu(ev) : noteMenu(ev, n);
    };
    wrap.append(el);
  }
  known = new Set(nodes.map(n => n.id));
  renderGroups();
  applyVisualFilter();
  $('empty').hidden = !!nodes.length;
  drawEdges();
  transform();
  updateButtons();
}
function select(id) {
  setSelection(id ? [id] : [], id);
}
function edit(id) {
  if (locked()) return;
  if (folded.has(id)) setDepth(2, false);
  finishEdit();
  let n = nodes.find(n => n.id === id);
  if (!n) return;
  if (view.z < 0.55) focusNote(id);
  select(id);
  let el = $(id),
    body = el.querySelector('.body');
  let ta = document.createElement('textarea');
  ta.value = n.text;
  ta.placeholder = promptFor(n) || 'Write your thought…';
  ta.rows = Math.max(2, n.text.split('\n').length);
  el.classList.add('editing');
  body.replaceChildren(ta);
  editing = { id, ta, original: n.text };
  contextUI();
  ta.onpointerdown = e => e.stopPropagation();
  ta.ondblclick = e => e.stopPropagation();
  ta.oninput = () => {
    ta.style.height = 'auto';
    ta.style.height = ta.scrollHeight + 'px';
    drawEdges();
  };
  ta.onblur = () => finishEdit();
  ta.onkeydown = e => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      finishEdit();
    }
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      finishEdit();
    }
  };
  ta.focus();
  ta.select();
  ta.style.height = ta.scrollHeight + 'px';
  drawEdges();
}
function finishEdit() {
  if (!editing) return;
  let { id, ta, original } = editing;
  editing = null;
  let n = nodes.find(n => n.id === id);
  if (n && original !== ta.value) {
    commit();
    n.text = ta.value;
    after();
  }
  render();
}
function add(p, type = 'Note', text = '', start = true) {
  setHand(false);
  finishEdit();
  if (depth < 2) setDepth(2, false);
  commit();
  let n = { id: uid(), argument: argumentAt(p), type, text, x: Math.round(p.x), y: Math.round(p.y) };
  nodes.push(n);
  selected = n.id;
  render();
  after();
  if (start) edit(n.id);
  return n;
}
function beginConnect(id = null) {
  setHand(false);
  selection.clear();
  picked = null;
  fan = false;
  originSide = null;
  finishEdit();
  connecting = true;
  source = id;
  selected = id || selected;
  canvas.classList.add('connect');
  status(id ? 'Select the destination note.' : 'Select the source note.');
  render();
}
function endConnect() {
  fan = false;
  originSide = null;
  connecting = false;
  source = null;
  canvas.classList.remove('connect');
  status('');
  render();
}
function connectTo(id, keep = false, side = null) {
  let created;
  selection.clear();
  if (!source) {
    source = id;
    selected = id;
    status('Select the destination note.');
    render();
    return;
  }
  if (source === id) {
    endConnect();
    return;
  }
  if (!edges.some(e => e.from === source && e.to === id)) {
    commit();
    edges.push({
      id: eid(),
      from: source,
      to: id,
      type: choices({ from: source, to: id })[0],
      label: '',
      ...(originSide ? { start: originSide } : {}),
      ...(side ? { end: side } : {})
    });
    created = edges.at(-1);
    after();
  }
  if (keep || fan) {
    fan = true;
    connecting = true;
    selected = source;
    canvas.classList.add('connect');
    status('Click more destinations. Esc finishes branching.');
    render();
  } else {
    selected = id;
    endConnect();
  }
  if (created) suggest(created);
}
function nodeDown(ev, n, el) {
  if (ev.target.tagName !== 'TEXTAREA' && !editing) canvas.focus?.();
  if (ev.button !== 0 || ev.target.tagName === 'TEXTAREA') return;
  if (space) return;
  if (whatIf) {
    ev.stopPropagation();
    knock(n.id);
    return;
  }
  if (pres) {
    ev.stopPropagation();
    const i = pres.order.indexOf(n.id);
    if (i >= 0) {
      pres.i = i;
      showPresent();
    }
    return;
  }
  ev.stopPropagation();
  if (connecting) {
    connectTo(n.id, ev.shiftKey);
    return;
  }
  finishEdit();
  if (ev.shiftKey || ev.ctrlKey || ev.metaKey) {
    let ids = new Set(selection);
    if (ids.has(n.id)) ids.delete(n.id);
    else ids.add(n.id);
    setSelection([...ids], n.id);
    return;
  }
  if (!selection.has(n.id)) select(n.id);
  else {
    selected = n.id;
    refreshSelection();
  }
  moveNodes(ev, selectedNodes());
}
canvas.onpointerdown = ev => {
  if (ev.button !== 0 && ev.button !== 1) return;
  if (ev.target.closest('.edgehit')) return;
  hideMenu();
  if (connecting && !space) {
    endConnect();
    return;
  }
  finishEdit();
  if (ev.shiftKey && !space && !locked()) {
    marquee(ev);
    return;
  }
  select(null);
  startPan(ev);
};
let handMode = false,
  panStop = null;
function setHand(on) {
  handMode = on;
  if (on) {
    finishEdit();
    hideMenu();
    if (connecting) endConnect();
  }
  canvas.classList.toggle('hand', on);
  $('panTool').setAttribute('aria-pressed', String(on));
}
$('panTool').onclick = () => setHand(!handMode);
function startPan(ev) {
  if (panStop || pinch) return;
  const x = ev.clientX,
    y = ev.clientY,
    ox = view.x,
    oy = view.y;
  canvas.classList.add('pan');
  function move(e) {
    if (e.pointerId !== ev.pointerId || pinch) return;
    view.x = ox + e.clientX - x;
    view.y = oy + e.clientY - y;
    transform();
  }
  function stop(e) {
    if (e && e.type !== 'blur' && e.pointerId !== ev.pointerId) return;
    panStop = null;
    canvas.classList.remove('pan');
    window.removeEventListener('pointermove', move);
    for (const t of ['pointerup', 'pointercancel', 'blur']) window.removeEventListener(t, stop);
    persist();
  }
  panStop = stop;
  window.addEventListener('pointermove', move);
  for (const t of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(t, stop);
}
canvas.ondblclick = e => {
  if (locked()) return;
  if (e.altKey) {
    fit();
    return;
  }
  if (!e.target.closest('.note') && !e.target.closest('.edgehit')) addPicker(e.clientX, e.clientY, point(e.clientX, e.clientY));
};
canvas.oncontextmenu = e => {
  e.preventDefault();
  finishEdit();
  let p = point(e.clientX, e.clientY);
  showMenu(e.clientX, e.clientY, [
    ['Add note ›', () => addPicker(e.clientX, e.clientY, p), 'N'],
    ['Paste', () => pasteSubgraph(p), 'Ctrl+V'],
    ['Start a separate argument', () => newArgument(p)],
    null,
    ['Templates…', () => openGallery()],
    ['Select all', () => setSelection(nodes.map(n => n.id)), 'Ctrl+A'],
    ['Fit to screen', fit, 'F']
  ]);
};
function showMenu(x, y, items) {
  if (locked()) return;
  cancelSample();
  menu.replaceChildren();
  for (const item of items) {
    if (item === speedSetting) {
      menu.append(speedSetting());
      continue;
    }
    if (!item) {
      menu.append(document.createElement('hr'));
      continue;
    }
    let [label, fn, key, accent] = item,
      b = document.createElement('button');
    if (accent && GLYPH[label]) b.append(typeIcon(label, accent));
    else if (accent) {
      let dot = document.createElement('i');
      dot.className = 'dot';
      dot.style.setProperty('--accent', accent);
      b.append(dot);
    }
    if (item[6]) {
      const t = document.createElement('span');
      t.className = 'menuText';
      t.append(document.createTextNode(label), uiText('small', item[6]));
      b.append(t);
    } else b.append(document.createTextNode(label));
    if (key) {
      let k = document.createElement('span');
      k.className = 'muted';
      k.textContent = key;
      b.append(k);
    }
    if (item[4]) {
      b.onpointerenter = () => sampleLayout(item[4], b, item[5]);
      b.onpointerleave = cancelSample;
      b.onfocus = () => sampleLayout(item[4], b, item[5]);
      b.onblur = cancelSample;
    }
    b.onclick = () => {
      hideMenu();
      fn();
    };
    menu.append(b);
  }
  menu.hidden = false;
  menu.style.left = Math.max(6, Math.min(x, innerWidth - menu.offsetWidth - 6)) + 'px';
  menu.style.top = Math.max(6, Math.min(y, innerHeight - menu.offsetHeight - 6)) + 'px';
  menu.focus({ preventScroll: true });
}
function hideMenu() {
  cancelSample();
  const inside = menu.contains(document.activeElement);
  menu.hidden = true;
  if (inside) canvas.focus({ preventScroll: true });
}
document.addEventListener('pointerdown', e => {
  if (!menu.contains(e.target) && !e.target.closest('#file')) hideMenu();
});
function remove(id) {
  select(id);
  removeSelected();
}
function duplicate(n) {
  let c = add({ x: n.x + 24, y: n.y + 100 }, n.type, n.text, false);
  select(c.id);
}
function typeRows(pick, current, more) {
  const rare = Object.keys(ABOUT).filter(t => !COMMON.includes(t)),
    row = (t, i) => [t, () => pick(t), t === current ? '✓' : String(i + 1), TYPES[t], null, null, ABOUT[t]];
  return more ? rare.map(row) : COMMON.map(row);
}
function typePicker(x, y, pick, current, more = false) {
  showMenu(x, y, [
    ...typeRows(pick, current, more),
    null,
    [more ? '‹ Common types' : 'More types ›', () => typePicker(x, y, pick, current, !more)]
  ]);
}
function typeMenu(x, y, n) {
  typePicker(
    x,
    y,
    t => {
      const list = selection.has(n.id) ? selectedNodes() : [n];
      commit();
      list.forEach(v => (v.type = t));
      render();
      after();
    },
    n.type,
    !COMMON.includes(n.type)
  );
}
function addPicker(x, y, p) {
  typePicker(x, y, t => {
    add(p, t);
    tick('add');
  });
}
function noteMenu(e, n) {
  let x = e.clientX,
    y = e.clientY;
  showMenu(x, y, [
    ['Edit note', () => edit(n.id)],
    ['Move to argument ›', () => assignMenu(x, y, [n.id])],
    n.answer ? ['Reveal the answer', () => revealGap(n)] : ['Turn into a gap', () => toggleGaps()],
    ['Present up to here', () => startPresent(n.id)],
    ['Focus pathway', () => focusOn(n.id, 'all')],
    ['Appearance…', () => appearance(n)],
    [n.locked ? 'Unpin' : 'Pin', pinSelection],
    ['Change type…', () => typeMenu(x, y, n)],
    ['Connect from here', () => beginConnect(n.id)],
    [
      'Add linked note',
      () => {
        commit();
        let c = { id: uid(), argument: n.argument, type: 'Note', text: '', x: n.x + 260, y: n.y };
        nodes.push(c);
        edges.push({ id: eid(), from: n.id, to: c.id, type: 'Supports', label: '' });
        selected = c.id;
        render();
        after();
        edit(c.id);
      }
    ],
    ['Duplicate', () => duplicate(n)],
    ['Copy note', copySubgraph],
    ['Collapse what follows', () => collapseBranch(n.id)],
    null,
    ['Delete note', () => remove(n.id), 'Del']
  ]);
}
function edgeMenu(e, edge) {
  showMenu(e.clientX, e.clientY, [
    ['Change meaning ›', () => openEdge(edge)],
    ['Edit label', () => editText(edge)],
    ['Reverse direction', () => reverseLine(edge)],
    [
      'Delete connection',
      () => {
        commit();
        edges = edges.filter(x => x.id !== edge.id);
        render();
        after();
      }
    ]
  ]);
}
function zoomAt(f, x, y) {
  let p = point(x, y),
    b = canvas.getBoundingClientRect();
  view.z = Math.max(0.1, Math.min(2.5, view.z * f));
  view.x = x - b.left - p.x * view.z;
  view.y = y - b.top - p.y * view.z;
  transform();
}
function zoomCenter(f) {
  let b = canvas.getBoundingClientRect();
  smoothZoom(Math.log(f), b.left + b.width / 2, b.top + b.height / 2, false);
}
canvas.addEventListener('wheel', wheelZoom, { passive: false });
function fit() {
  stopZoom();
  if (!nodes.length) {
    view = { x: 0, y: 0, z: 1 };
    transform();
    persist();
    return;
  }
  let g =
      depth < 2
        ? nodes.filter(n => !folded.has(n.id)).map(geom)
        : [...visualGeometry().values(), ...argumentNames().map(frameBox), ...extraBoxes(), ...(cmp?.ghosts || [])],
    l = Math.min(...g.map(n => n.x)),
    r = Math.max(...g.map(n => n.x + n.w)),
    t = Math.min(...g.map(n => n.y)),
    b = Math.max(...g.map(n => n.y + n.h));
  const foot = $('guide').offsetWidth && innerWidth <= 900 ? 60 : 0;
  view.z = Math.max(
    0.15,
    Math.min(
      1.1,
      (canvas.clientWidth - (innerWidth < 650 ? 36 : 120)) / Math.max(1, r - l),
      (canvas.clientHeight - 130 - foot) / Math.max(1, b - t)
    )
  );
  view.x = (canvas.clientWidth - (r - l) * view.z) / 2 - l * view.z;
  view.y = (canvas.clientHeight - foot - (b - t) * view.z) / 2 - t * view.z;
  transform();
  persist();
}
