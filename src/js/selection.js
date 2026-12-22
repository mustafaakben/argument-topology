function normalizeSelection() {
  const ids = new Set(nodes.map(n => n.id));
  selection = new Set([...selection].filter(id => ids.has(id)));
  if (!selected) selection.clear();
  else if (ids.has(selected) && !selection.has(selected)) selection = new Set([selected]);
  else if (!ids.has(selected)) selected = [...selection].at(-1) || null;
}
function setSelection(ids, primary = null) {
  let had = picked;
  picked = null;
  selection = new Set(ids.filter(id => nodes.some(n => n.id === id) && !folded.has(id)));
  selected = selection.has(primary) ? primary : [...selection].at(-1) || null;
  refreshSelection();
  if (had) drawEdges();
}
function refreshSelection() {
  document.querySelectorAll('#notes .note').forEach(el => el.classList.toggle('selected', selection.has(el.id)));
  for (const g of groups) {
    const el = $('proxy-' + g.id);
    if (el)
      el.classList.toggle(
        'selected',
        g.members.every(id => selection.has(id))
      );
  }
  updateButtons();
  contextUI();
  markReading();
}
function selectedNodes() {
  normalizeSelection();
  return nodes.filter(n => selection.has(n.id));
}
function collapsedGroup(id) {
  return groups.find(g => g.collapsed && g.members.includes(id));
}
function pruneGroups() {
  let ids = new Set(nodes.map(n => n.id));
  for (let id of noteHeights.keys()) if (!ids.has(id)) noteHeights.delete(id);
  groups = groups.filter(g => {
    g.members = g.members.filter(id => ids.has(id));
    return g.members.length;
  });
}
function groupBounds(g) {
  let members = nodes.filter(n => g.members.includes(n.id));
  if (!members.length) return null;
  let x = Math.min(...members.map(n => n.x)),
    y = Math.min(...members.map(n => n.y));
  if (g.collapsed) return { x, y, w: 188, h: 76 };
  let a = members.map(geom);
  return { x: x - 16, y: y - 34, w: Math.max(...a.map(n => n.x + n.w)) - x + 32, h: Math.max(...a.map(n => n.y + n.h)) - y + 50 };
}
function visualGeometry() {
  let m = new Map();
  for (let n of nodes) if (!collapsedGroup(n.id)) m.set(n.id, geom(n));
  for (let g of groups)
    if (g.collapsed) {
      let b = groupBounds(g);
      if (b) m.set('proxy-' + g.id, b);
    }
  return m;
}
function visualEdges() {
  let key = id => {
    let g = collapsedGroup(id);
    return g ? 'proxy-' + g.id : id;
  };
  return edges.map(e => ({ ...e, from: key(e.from), to: key(e.to), original: e })).filter(e => e.from !== e.to);
}
function moveNodes(ev, list, frameMove = false) {
  if (list.some(n => n.locked)) {
    status('Unpin the selection to move it.');
    return;
  }
  let originalPaths = new Map(paths);
  let ox = view.x,
    oy = view.y,
    sx = ev.clientX,
    sy = ev.clientY,
    positions = list.map(n => ({ n, x: n.x, y: n.y })),
    moved = false;
  drag = { kind: 'nodes' };
  const move = e => {
    if (!moved && Math.hypot(e.clientX - sx, e.clientY - sy) > 5) {
      commit();
      moved = true;
    }
    if (moved) {
      dragScroll(e, move);
      $('floatBar').hidden = true;
      let [dx, dy] = snapDelta(
        positions,
        (e.clientX - sx + ox - view.x) / view.z,
        (e.clientY - sy + oy - view.y) / view.z,
        e.altKey
      );
      for (let p of positions) {
        p.n.x = Math.round(p.x + dx);
        p.n.y = Math.round(p.y + dy);
        let el = $(p.n.id);
        if (el) {
          el.style.left = p.n.x + 'px';
          el.style.top = p.n.y + 'px';
        }
      }
      if (!frameMove && list.length === 1 && !e.altKey) {
        let latest = paths;
        paths = originalPaths;
        dragTarget(list[0], point(e.clientX, e.clientY));
        paths = latest;
        measureMove(list[0]);
      } else dropLine = null;
      renderGroups();
      applyVisualFilter();
      scheduleEdges();
      drawMinimap();
    }
  };
  const stop = event => {
    stopScroll();
    if (event?.type === 'pointercancel') dropLine = null;
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', stop);
    window.removeEventListener('pointercancel', stop);
    drag = null;
    $('guides').replaceChildren();
    status('');
    if (dropLine && moved && list.length === 1) {
      splitLine(dropLine, list[0]);
      dropLine = null;
      render();
    }
    dropLine = null;
    contextUI();
    if (moved) {
      after();
      notifyChange('Notes moved');
    }
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', stop);
  window.addEventListener('pointercancel', stop);
}
function groupMenu(e, g) {
  e.preventDefault();
  e.stopPropagation();
  showMenu(e.clientX, e.clientY, [
    [g.collapsed ? 'Expand group' : 'Collapse group', () => toggleGroup(g)],
    ['Select group notes', () => setSelection(g.members)],
    [
      'Rename group…',
      async () => {
        const t = await ask({ title: 'Rename group', value: g.title, ok: 'Rename' });
        if (t && groups.includes(g)) {
          commit();
          g.title = t;
          render();
          after();
        }
      }
    ],
    [
      'Copy group',
      () => {
        setSelection(g.members);
        copySubgraph();
      }
    ],
    null,
    [
      'Ungroup',
      () => {
        commit();
        groups = groups.filter(x => x.id !== g.id);
        render();
        after();
      }
    ]
  ]);
}
function renderGroups() {
  const backdrop = $('groups'),
    proxies = $('proxies');
  backdrop.replaceChildren();
  proxies.replaceChildren();
  drawArguments(backdrop);
  for (const g of groups) {
    let b = groupBounds(g);
    if (!b) continue;
    let el = document.createElement('div');
    el.className = g.collapsed ? 'note group-proxy' : 'group-frame';
    el.id = 'proxy-' + g.id;
    el.style.cssText = 'left:' + b.x + 'px;top:' + b.y + 'px;width:' + b.w + 'px;height:' + b.h + 'px;--accent:#7565b6';
    let title = document.createElement('div');
    title.className = 'group-title';
    title.textContent = g.title;
    let toggle = document.createElement('button');
    toggle.className = 'group-toggle';
    toggle.textContent = g.collapsed ? '＋' : '−';
    toggle.title = g.collapsed ? 'Expand group' : 'Collapse group';
    toggle.onpointerdown = e => e.stopPropagation();
    toggle.onclick = e => {
      e.stopPropagation();
      toggleGroup(g);
    };
    title.append(toggle);
    el.append(title);
    if (g.collapsed) {
      let info = document.createElement('div');
      info.className = 'group-count';
      info.textContent = g.members.length + ' notes · collapsed';
      el.append(info);
      el.classList.toggle(
        'selected',
        g.members.every(id => selection.has(id))
      );
      proxies.append(el);
    } else backdrop.append(el);
    el.oncontextmenu = e => groupMenu(e, g);
    el.ondblclick = e => {
      e.stopPropagation();
      toggleGroup(g);
    };
    title.onpointerdown = e => {
      if (e.button !== 0 || space) return;
      e.stopPropagation();
      finishEdit();
      setSelection(g.members);
      moveNodes(
        e,
        nodes.filter(n => g.members.includes(n.id))
      );
    };
    if (g.collapsed)
      el.onpointerdown = e => {
        if (e.button !== 0 || space) return;
        e.stopPropagation();
        finishEdit();
        setSelection(g.members);
        moveNodes(
          e,
          nodes.filter(n => g.members.includes(n.id))
        );
      };
  }
  drawSides(backdrop);
}
async function makeGroup(ids = selectedNodes().map(n => n.id), collapsed = false, title = null) {
  ids = [...new Set(ids)].filter(id => nodes.some(n => n.id === id));
  if (ids.length < 2) {
    status('Select at least two notes to group.');
    return;
  }
  if (new Set(nodes.filter(n => ids.includes(n.id)).map(n => n.argument)).size > 1) {
    status('Move these notes to the same argument before grouping.');
    return;
  }
  if (title === null) {
    title = await ask({ title: 'Name this group', value: 'Group', ok: 'Group' });
    if (title === null) return;
  }
  finishEdit();
  commit();
  groups = groups.map(g => ({ ...g, members: g.members.filter(id => !ids.includes(id)) })).filter(g => g.members.length);
  groups.push({
    id: 'g' + seq++,
    title:
      String(title || 'Argument group')
        .trim()
        .slice(0, 100) || 'Argument group',
    members: ids,
    collapsed
  });
  setSelection(ids);
  render();
  after();
  notifyChange(collapsed ? 'Branch collapsed' : 'Group created');
}
function toggleGroup(g) {
  finishEdit();
  commit();
  g.collapsed = !g.collapsed;
  select(null);
  render();
  after();
}
function collapseBranch(root) {
  const seen = new Set([root]),
    q = [root];
  for (let i = 0; i < q.length; i++)
    for (const e of edges)
      if (e.from === q[i] && !seen.has(e.to)) {
        seen.add(e.to);
        q.push(e.to);
      }
  if (seen.size < 2) {
    status('This note has no downstream branch.');
    return;
  }
  let n = nodes.find(n => n.id === root);
  makeGroup([...seen], true, (n.text || n.type).slice(0, 55));
}
function expandAll() {
  if (!groups.some(g => g.collapsed)) return;
  commit();
  groups.forEach(g => (g.collapsed = false));
  render();
  after();
}
function removeSelected() {
  finishEdit();
  let ids = new Set(selectedNodes().map(n => n.id));
  if (!ids.size) return;
  commit();
  nodes = nodes.filter(n => !ids.has(n.id));
  edges = edges.filter(e => !ids.has(e.from) && !ids.has(e.to));
  pruneGroups();
  select(null);
  render();
  after();
  notifyChange(ids.size === 1 ? 'Note deleted' : ids.size + ' notes deleted');
}
function marquee(ev) {
  const b = canvas.getBoundingClientRect(),
    sx = ev.clientX,
    sy = ev.clientY,
    initial = [...selection],
    box = $('marquee');
  box.hidden = false;
  const move = e => {
    let left = Math.min(sx, e.clientX) - b.left,
      top = Math.min(sy, e.clientY) - b.top,
      w = Math.abs(e.clientX - sx),
      h = Math.abs(e.clientY - sy);
    box.style.cssText = 'left:' + left + 'px;top:' + top + 'px;width:' + w + 'px;height:' + h + 'px';
    let p = point(b.left + left, b.top + top),
      r = { x: p.x, y: p.y, w: w / view.z, h: h / view.z };
    let picked = [];
    for (let [id, g] of visualGeometry())
      if (overlap(r, g)) {
        const group = groups.find(t => 'proxy-' + t.id === id);
        picked.push(...(group ? group.members : [id]));
      }
    setSelection([...initial, ...picked]);
  };
  const stop = () => {
    box.hidden = true;
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', stop);
    window.removeEventListener('pointercancel', stop);
  };
  move(ev);
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', stop);
  window.addEventListener('pointercancel', stop);
}
function alignmentPositions(items, mode) {
  let p = items.map(n => ({ ...n }));
  if (p.length < 2) return p;
  if (mode === 'left' || mode === 'center-x' || mode === 'right') {
    let l = Math.min(...p.map(n => n.x)),
      r = Math.max(...p.map(n => n.x + n.w));
    for (let n of p) n.x = mode === 'left' ? l : mode === 'right' ? r - n.w : (l + r - n.w) / 2;
  } else if (mode === 'top' || mode === 'center-y' || mode === 'bottom') {
    let t = Math.min(...p.map(n => n.y)),
      b = Math.max(...p.map(n => n.y + n.h));
    for (let n of p) n.y = mode === 'top' ? t : mode === 'bottom' ? b - n.h : (t + b - n.h) / 2;
  } else {
    let axis = mode === 'distribute-x' ? 'x' : 'y',
      size = axis === 'x' ? 'w' : 'h';
    p.sort((a, b) => a[axis] - b[axis]);
    let start = p[0][axis],
      end = p.at(-1)[axis] + p.at(-1)[size],
      gap = Math.max(20, (end - start - p.reduce((sum, n) => sum + n[size], 0)) / (p.length - 1));
    let offset = start;
    for (let n of p) {
      n[axis] = offset;
      offset += n[size] + gap;
    }
  }
  return p.map(n => ({ ...n, x: Math.round(n.x), y: Math.round(n.y) }));
}
function alignSelection(mode) {
  let chosen = selectedNodes().filter(n => !n.locked && !collapsedGroup(n.id));
  if (chosen.length < 2) {
    status('Select at least two expanded notes.');
    return;
  }
  commit();
  let pos = alignmentPositions(
    chosen.map(n => ({ id: n.id, ...geom(n) })),
    mode
  );
  for (const p of pos) {
    let n = nodes.find(n => n.id === p.id);
    n.x = p.x;
    n.y = p.y;
  }
  render();
  after();
  notifyChange('Selection arranged');
}
function alignmentMenu(x, y) {
  showMenu(x, y, [
    ['Align left', () => alignSelection('left')],
    ['Align horizontal centers', () => alignSelection('center-x')],
    ['Align right', () => alignSelection('right')],
    null,
    ['Align top', () => alignSelection('top')],
    ['Align vertical centers', () => alignSelection('center-y')],
    ['Align bottom', () => alignSelection('bottom')],
    null,
    ['Distribute horizontally', () => alignSelection('distribute-x')],
    ['Distribute vertically', () => alignSelection('distribute-y')]
  ]);
}
function subgraphOf(ids, ns, es, gs) {
  let set = new Set(ids);
  return {
    format: 'argument-canvas-subgraph-v1',
    nodes: ns.filter(n => set.has(n.id)).map(n => ({ ...n })),
    edges: es.filter(e => set.has(e.from) && set.has(e.to)).map(e => ({ ...e })),
    groups: gs.filter(g => g.members.every(id => set.has(id))).map(g => ({ ...g, members: [...g.members] }))
  };
}
function remapSubgraph(d, x, y, newNode, newEdge, newGroup) {
  let minX = Math.min(...d.nodes.map(n => n.x)),
    minY = Math.min(...d.nodes.map(n => n.y)),
    map = new Map(d.nodes.map(n => [n.id, newNode()]));
  return {
    nodes: d.nodes.map(n => ({ ...n, id: map.get(n.id), x: Math.round(n.x - minX + x), y: Math.round(n.y - minY + y) })),
    edges: d.edges.map(e => ({ ...e, id: newEdge(), from: map.get(e.from), to: map.get(e.to) })),
    groups: (d.groups || []).map(g => ({ ...g, id: newGroup(), members: g.members.map(id => map.get(id)) }))
  };
}
function copySubgraph() {
  let list = selectedNodes();
  if (!list.length) return;
  clipboard = subgraphOf(
    list.map(n => n.id),
    nodes,
    edges,
    groups
  );
  navigator.clipboard?.writeText(JSON.stringify(clipboard)).catch(() => {});
  status('Copied ' + clipboard.nodes.length + ' notes and ' + clipboard.edges.length + ' connections.');
}
function pasteSubgraph(where = center(), d = clipboard) {
  if (!d?.nodes?.length) {
    status('Copy a selection first.');
    return;
  }
  finishEdit();
  commit();
  let fresh = remapSubgraph(d, where.x, where.y, uid, eid, () => 'g' + seq++);
  nodes.push(...fresh.nodes);
  edges.push(...fresh.edges);
  groups.push(...fresh.groups);
  setSelection(fresh.nodes.map(n => n.id));
  render();
  after();
  status('Pasted ' + fresh.nodes.length + ' notes.');
}
function duplicateSelection() {
  let sel = selectedNodes();
  if (!sel.length) return;
  let d = subgraphOf(
    sel.map(n => n.id),
    nodes,
    edges,
    groups
  );
  pasteSubgraph({ x: Math.min(...sel.map(n => n.x)) + 36, y: Math.max(...sel.map(n => n.y + geom(n).h)) + 50 }, d);
}
function multiMenu(e) {
  let x = e.clientX,
    y = e.clientY;
  showMenu(x, y, [
    ['Turn into gaps', () => toggleGaps()],
    ['Move to argument ›', () => assignMenu(x, y, [...selection])],
    ['Group selected notes…', () => makeGroup()],
    ['Appearance…', () => appearance(selectedNodes()[0])],
    ['Pin / unpin', pinSelection],
    [
      'Collapse selection',
      () =>
        makeGroup(
          selectedNodes().map(n => n.id),
          true
        )
    ],
    ['Align / distribute…', () => alignmentMenu(x, y)],
    null,
    ['Copy', copySubgraph, 'Ctrl+C'],
    ['Duplicate', duplicateSelection, 'Ctrl+D'],
    ['Delete selected notes', removeSelected, 'Del']
  ]);
}
