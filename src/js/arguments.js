function argumentNames() {
  return [...new Set(nodes.map(n => n.argument).filter(Boolean))];
}
function membersOf(name) {
  return nodes.filter(n => n.argument === name);
}
function uniqueArgument(base) {
  const used = new Set(argumentNames());
  let i = 1;
  if (!base) {
    while (used.has('Argument ' + i)) i++;
    return 'Argument ' + i;
  }
  base = base.trim().slice(0, 90);
  let name = base;
  while (used.has(name)) name = base + ' (' + ++i + ')';
  return name;
}
function frameBox(name) {
  const ids = new Set(membersOf(name).map(n => n.id));
  const shapes = nodes.filter(n => ids.has(n.id) && !collapsedGroup(n.id)).map(geom);
  for (const g of groups)
    if (g.members.some(id => ids.has(id))) {
      let b = groupBounds(g);
      if (b) shapes.push(b);
    }
  const r = boundsOf(shapes, 38);
  r.y -= 36;
  r.h += 36;
  r.w = Math.max(r.w, 306);
  return r;
}
function argumentAt(p) {
  return argumentNames().find(name => {
    const b = frameBox(name);
    return p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h;
  });
}
function fitArgument(name) {
  if (!name) return fit();
  stopZoom();
  const b = frameBox(name);
  view.z = Math.max(0.1, Math.min(1.1, (canvas.clientWidth - 64) / b.w, (canvas.clientHeight - 100) / b.h));
  view.x = canvas.clientWidth / 2 - (b.x + b.w / 2) * view.z;
  view.y = (canvas.clientHeight - 40) / 2 - (b.y + b.h / 2) * view.z;
  transform();
  persist();
}
function beside() {
  const bounds = nodes.length ? boundsOf(nodes.map(geom)) : null;
  return bounds ? { x: bounds.x + bounds.w + 230, y: bounds.y } : { x: 0, y: 0 };
}
function frameExisting() {
  if (!nodes.length || argumentNames().length) return;
  const title = $('name').value.trim();
  const old = title && title !== 'Untitled argument' ? title.slice(0, 90) : 'Argument 1';
  nodes.forEach(n => (n.argument = old));
}
function newArgument(at) {
  finishEdit();
  setHand(false);
  if (connecting) endConnect();
  commit();
  frameExisting();
  const title = uniqueArgument();
  const p =
    at && !argumentAt(at) && !argumentNames().some(k => overlap(frameBox(k), { x: at.x - 38, y: at.y - 74, w: 306, h: 215 }))
      ? at
      : beside();
  const n = { id: uid(), argument: title, type: 'Claim', text: '', x: Math.round(p.x), y: Math.round(p.y) };
  nodes.push(n);
  select(n.id);
  render();
  fitArgument(title);
  after();
  edit(n.id);
}
function setArgument(ids, name) {
  const targets = new Set(ids);
  for (const g of groups) if (g.members.some(id => targets.has(id))) g.members.forEach(id => targets.add(id));
  finishEdit();
  commit();
  for (const n of nodes)
    if (targets.has(n.id)) {
      if (name) n.argument = name;
      else delete n.argument;
    }
  select(null);
  render();
  after();
  notifyChange(name ? 'Argument updated' : 'Notes are no longer in an argument');
}
function assignMenu(x, y, ids) {
  showMenu(x, y, [
    ['New argument from selection', () => setArgument(ids, uniqueArgument())],
    ...argumentNames().map(name => ['Move to ' + name, () => setArgument(ids, name)]),
    null,
    ['Take out of argument', () => setArgument(ids, null)]
  ]);
}
function argumentData(name) {
  const d = subgraphOf(
    membersOf(name).map(n => n.id),
    nodes,
    edges,
    groups
  );
  return { ...d, format: 'argument-canvas-v2', title: name, connectorMode };
}
function appendArgument(d) {
  if (!d?.nodes?.length) throw Error('No notes to add.');
  finishEdit();
  commit();
  frameExisting();
  const p = beside(),
    fresh = remapSubgraph(d, p.x, p.y, uid, eid, () => 'g' + seq++);
  const name = uniqueArgument(d.title || 'Imported argument');
  fresh.nodes.forEach(n => (n.argument = name));
  if (d.reading) {
    if (!reading) reading = d.reading;
    else if (reading.text !== d.reading.text) fresh.nodes.forEach(n => delete n.quote);
  }
  nodes.push(...fresh.nodes);
  edges.push(...fresh.edges);
  groups.push(...fresh.groups);
  select(null);
  render();
  fit();
  after();
  notifyChange('Argument added');
}
$('frameSelected').onclick = e => {
  const b = e.currentTarget.getBoundingClientRect();
  assignMenu(b.left, b.bottom + 4, [...selection]);
};
function releaseFrame(name) {
  const ids = membersOf(name).map(n => n.id);
  if (!ids.length) return;
  hideMenu();
  setArgument(ids, null);
  setSelection(ids);
  notifyChange('Frame removed · notes and links kept');
}
function mergeInto(name, destination) {
  if (name === destination || !membersOf(destination).length || !membersOf(name).length) return;
  setArgument(
    membersOf(name).map(n => n.id),
    destination
  );
  fitArgument(destination);
  notifyChange('Arguments combined');
}
function frameMenu(name, x, y) {
  const list = membersOf(name),
    ids = list.map(n => n.id);
  showMenu(x, y, [
    ['Zoom to argument', () => fitArgument(name)],
    ['Present this argument', () => startPresent(null, name)],
    ['Layout this argument ›', () => layoutMenu(x, y, name)],
    null,
    ['Rename…', () => renameArgument(name)],
    ['Select notes', () => setSelection(ids)],
    ['Duplicate argument', () => appendArgument(argumentData(name))],
    ['Export this argument · JSON', () => downloadObject(argumentData(name), 'argument.json')],
    null,
    ...(argumentNames().length > 1
      ? [
          [
            'Combine into ›',
            () =>
              showMenu(x, y, [
                ['‹ Back', () => frameMenu(name, x, y)],
                null,
                ...argumentNames()
                  .filter(t => t !== name)
                  .map(t => [t, () => mergeInto(name, t)])
              ])
          ]
        ]
      : []),
    ['Remove frame · keep notes', () => releaseFrame(name)]
  ]);
}
function organizeArguments(vertical) {
  finishEdit();
  const names = argumentNames();
  if (names.length < 2) return;
  const frames = names.map(name => ({ name, ...frameBox(name) }));
  if (nodes.some(n => n.argument && n.locked)) {
    status('Unpin notes before arranging all frames.');
    return;
  }
  const start = boundsOf(frames);
  let x = start.x,
    y = start.y;
  commit();
  for (const r of frames) {
    for (const n of membersOf(r.name)) {
      n.x += x - r.x;
      n.y += y - r.y;
    }
    if (vertical) y += r.h + 100;
    else x += r.w + 100;
  }
  select(null);
  render();
  fit();
  after();
  notifyChange('Arguments arranged');
}
function argumentsMenu(x, y) {
  showMenu(x, y, [
    ['New argument', () => newArgument()],
    ['Fit all', fit],
    ...(argumentNames().length > 1
      ? [
          ['Arrange side by side', () => organizeArguments(false)],
          ['Stack vertically', () => organizeArguments(true)]
        ]
      : []),
    null,
    ...argumentNames().map(name => [name, () => fitArgument(name), String(membersOf(name).length)])
  ]);
}
function drawArguments(layer) {
  for (const name of argumentNames()) {
    const r = frameBox(name),
      box = document.createElement('div');
    box.className = 'argumentFrame';
    box.style.cssText = 'left:' + r.x + 'px;top:' + r.y + 'px;width:' + r.w + 'px;height:' + r.h + 'px';
    const head = document.createElement('div');
    head.className = 'argTitle';
    head.title = 'Drag to move · Double-click to rename';
    const caption = uiText('strong', name),
      more = uiAction('•••', e => {
        const b = e.currentTarget.getBoundingClientRect();
        frameMenu(name, b.left, b.bottom + 4);
      });
    more.setAttribute('aria-label', 'Options for ' + name);
    more.onpointerdown = e => e.stopPropagation();
    head.append(caption, more);
    box.append(head);
    layer.append(box);
    head.oncontextmenu = e => {
      e.preventDefault();
      e.stopPropagation();
      frameMenu(name, e.clientX, e.clientY);
    };
    head.ondblclick = e => {
      e.stopPropagation();
      renameArgument(name);
    };
    head.onpointerdown = e => {
      if (e.button !== 0 || space) return;
      e.stopPropagation();
      finishEdit();
      const list = membersOf(name);
      setSelection(list.map(n => n.id));
      moveNodes(e, list, true);
    };
  }
}
