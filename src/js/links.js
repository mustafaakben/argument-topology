let picked = null,
  paths = new Map(),
  gesture = null,
  fan = false,
  originSide = null;
const sides = ['left', 'right', 'top', 'bottom'];
function centerOf(r) {
  return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
}
function pin(r, side, gap = 0) {
  return rectanglePort(r, sides.indexOf(side), 14, 0, gap).a;
}
function nearSide(r, p) {
  return sides.slice().sort((a, b) => dist(pin(r, a), p) - dist(pin(r, b), p))[0];
}
function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
function track(ev, move, end, cancel = () => {}, scroll = false) {
  ev.stopPropagation();
  ev.preventDefault();
  let moved = false;
  function step(e) {
    if (!moved && dist({ x: e.clientX, y: e.clientY }, { x: ev.clientX, y: ev.clientY }) < 3) return;
    moved = true;
    if (scroll) dragScroll(e, step);
    move(point(e.clientX, e.clientY), e);
  }
  function clean() {
    if (scroll) stopScroll();
    gesture = null;
    window.removeEventListener('pointermove', step);
    window.removeEventListener('pointerup', up);
    window.removeEventListener('pointercancel', abort);
    $('ghost').replaceChildren();
    document.querySelectorAll('.drop-target').forEach(el => el.classList.remove('drop-target'));
  }
  function up(e) {
    clean();
    end(point(e.clientX, e.clientY), e, moved);
    contextUI();
  }
  function abort() {
    clean();
    cancel();
    contextUI();
  }
  gesture = abort;
  window.addEventListener('pointermove', step);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', abort);
}
function wire(ev, id, side, edge = null, which = 'to') {
  if (ev.button !== 0) return;
  let fixed = edge ? edge[which === 'to' ? 'from' : 'to'] : id,
    r = visualGeometry().get(fixed);
  if (!r) return;
  const target = e => document.elementFromPoint(e.clientX, e.clientY)?.closest('#notes .note');
  const start = edge ? paths.get(edge.id).route(which === 'to' ? 0 : 1) : pin(r, side);
  track(
    ev,
    (p, e) => {
      let dest = target(e);
      document.querySelectorAll('.drop-target').forEach(el => el.classList.remove('drop-target'));
      if (dest && dest.id !== fixed) {
        dest.classList.add('drop-target');
        let box = geom(nodes.find(n => n.id === dest.id));
        p = pin(box, nearSide(box, p));
      }
      let axis = side ? (vectors[side][0] ? 'x' : 'y') : Math.abs(start.x - p.x) > Math.abs(start.y - p.y) ? 'x' : 'y',
        delta = (p[axis] - start[axis]) * 0.74;
      let line = svgEl('path', {
        d:
          'M' +
          xy(start) +
          ' C' +
          xy({ ...start, [axis]: start[axis] + delta }) +
          ' ' +
          xy({ ...p, [axis]: p[axis] - delta }) +
          ' ' +
          xy(p),
        stroke: '#6954c6',
        'stroke-width': 2 / view.z,
        'stroke-dasharray': '6 3',
        fill: 'none',
        'marker-end': arrow('#6954c6')
      });
      $('ghost').replaceChildren(line);
    },
    (p, e, moved) => {
      if (!moved && edge) return;
      if (!moved && !edge) {
        if (!e.shiftKey && !e.ctrlKey && !e.metaKey) {
          newNeighbor(id, side);
          return;
        }
        beginConnect(id);
        originSide = side;
        fan = e.shiftKey;
        return;
      }
      const dest = target(e);
      if (
        !dest &&
        !edge &&
        moved &&
        e.clientY > canvas.getBoundingClientRect().top &&
        e.clientY < innerHeight &&
        e.clientX >= 0 &&
        e.clientX < innerWidth &&
        !document.elementFromPoint(e.clientX, e.clientY)?.closest('.note,button,dialog')
      ) {
        linked(id, p, side);
        return;
      }
      if (!dest || dest.id === fixed) return;
      const destSide = nearSide(geom(nodes.find(n => n.id === dest.id)), p);
      if (edge) {
        commit();
        edge[which] = dest.id;
        edge[which === 'to' ? 'end' : 'start'] = destSide;
        delete edge.bends;
        delete edge.shift;
        render();
        after();
      } else {
        source = id;
        originSide = side;
        connectTo(dest.id, e.shiftKey, destSide);
      }
    },
    () => {},
    true
  );
}
function selectLine(e) {
  if (locked()) return;
  tick('link');
  finishEdit();
  connecting = false;
  canvas.classList.remove('connect');
  source = null;
  select(null);
  picked = e.id;
  drawEdges();
}
function changeEdge(e, fn) {
  commit();
  fn(e);
  render();
  after();
}
function deleteLine(e) {
  changeEdge(e, () => {
    edges = edges.filter(x => x !== e);
    picked = null;
  });
  notifyChange('Connection deleted');
}
function openEdge(e, more = false) {
  const p = paths.get(e.id)?.route(0.5) || center(),
    b = canvas.getBoundingClientRect(),
    x = b.left + view.x + p.x * view.z + 14,
    y = b.top + view.y + p.y * view.z + 14,
    list = more ? REL.filter(r => !REL_COMMON.includes(r)) : REL_COMMON;
  showMenu(x, y, [
    ...list.map((r, i) => [
      r,
      () => {
        tick('link');
        changeEdge(e, () => {
          e.type = r;
          delete e.dashed;
        });
      },
      e.type === r ? '✓' : String(i + 1),
      FAMILIES[REL_INFO[r][0]][0],
      null,
      null,
      REL_INFO[r][1]
    ]),
    null,
    [more ? '‹ Common links' : 'More links ›', () => openEdge(e, !more)],
    ['Write your own label…', () => editText(e)]
  ]);
}
function reverseLine(e) {
  changeEdge(e, () => {
    [e.from, e.to] = [e.to, e.from];
    [e.start, e.end] = [e.end, e.start];
    e.bends?.reverse();
  });
}
function editText(e) {
  let path = paths.get(e.id);
  if (!path) return;
  let box = $('inlineLabel'),
    p = path.label || path.route(0.5);
  box.hidden = false;
  box.style.left = Math.max(6, Math.min(innerWidth - 212, view.x + p.x * view.z - 100)) + 'px';
  box.style.top =
    Math.max(60, Math.min(innerHeight - 42, canvas.getBoundingClientRect().top + view.y + p.y * view.z - 17)) + 'px';
  box.value = e.label || e.type;
  box.onblur = () => {
    box.hidden = true;
    if (box.value !== e.label && edges.includes(e)) changeEdge(e, () => (e.label = box.value.trim()));
  };
  box.onkeydown = ev => {
    if (ev.key === 'Escape') {
      box.onblur = null;
      box.hidden = true;
    }
    if (ev.key === 'Enter') box.blur();
  };
  box.focus();
  box.select();
}
function labelDrag(ev, e) {
  let path = paths.get(e.id),
    base = path.route(0.5),
    start = path.label,
    prior = e.shift;
  track(
    ev,
    (p, v) => {
      e.shift = {
        x: start.x - base.x + (v.clientX - ev.clientX) / view.z,
        y: start.y - base.y + (v.clientY - ev.clientY) / view.z
      };
      drawEdges();
    },
    (p, v, m) => {
      if (m) {
        let next = e.shift;
        e.shift = prior;
        changeEdge(e, () => (e.shift = next));
      } else if (picked !== e.id) selectLine(e);
    },
    () => {
      e.shift = prior;
      drawEdges();
    }
  );
}
function bendDrag(ev, e, path, index) {
  let old = e.bends || [],
    a = centerOf(path.A),
    b = centerOf(path.B),
    base = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  track(
    ev,
    p => {
      const next = old.slice();
      next[index] = { x: p.x - base.x, y: p.y - base.y };
      e.bends = next;
      drawEdges();
    },
    (p, v, m) => {
      if (m) {
        let next = e.bends;
        e.bends = old;
        changeEdge(e, () => (e.bends = next));
      }
    },
    () => {
      e.bends = old;
      drawEdges();
    }
  );
}
function showBar(p, actions, box = null) {
  let bar = $('floatBar');
  bar.replaceChildren();
  for (let [name, fn, text, tone] of actions) {
    let b = document.createElement('button');
    if (text) {
      const dot = uiText('i', '', 'dot');
      dot.style.setProperty('--accent', tone);
      b.className = 'typeChip';
      b.title = 'Change type';
      b.append(GLYPH[text] ? typeIcon(text, tone) : dot, document.createTextNode(text + ' ▾'));
    } else iconButton(b, name);
    b.onclick = fn;
    bar.append(b);
  }
  bar.hidden = false;
  let x = view.x + p.x * view.z,
    y = canvas.getBoundingClientRect().top + view.y + p.y * view.z;
  bar.style.left = Math.max(5, Math.min(innerWidth - bar.offsetWidth - 5, x - bar.offsetWidth / 2)) + 'px';
  const ceiling = canvas.getBoundingClientRect().top + 7,
    limit = innerHeight - bar.offsetHeight - 8;
  const gap = box ? 39 : 17,
    above = y - bar.offsetHeight - gap,
    below = y + (box ? box.h * view.z : 0) + gap;
  const top = above >= ceiling ? above : below <= limit ? below : above - ceiling > limit - below ? ceiling : limit;
  bar.style.top = Math.max(ceiling, Math.min(limit, top)) + 'px';
}
function contextUI() {
  canvas.classList.toggle('suppressPorts', selection.size > 1 || !!drag || !!gesture || !!morph);
  const layer = $('handles');
  layer.replaceChildren();
  $('floatBar').hidden = true;
  if (editing || connecting || drag || gesture || morph) return;
  const whole = groups.find(g => g.members.length === selection.size && g.members.every(id => selection.has(id)));
  if (whole) {
    let b = groupBounds(whole);
    showBar({ x: b.x + b.w / 2, y: b.y }, [
      [whole.collapsed ? 'Expand' : 'Collapse', () => toggleGroup(whole)],
      ['Copy', copySubgraph],
      ['Duplicate', duplicateSelection],
      [
        'Ungroup',
        () => {
          commit();
          groups = groups.filter(x => x !== whole);
          render();
          after();
        }
      ]
    ]);
    return;
  }
  const e = edges.find(x => x.id === picked),
    path = paths.get(picked);
  if (e && path) {
    const menuAt = (ev, rows) => {
      const r = ev.currentTarget.getBoundingClientRect();
      showMenu(r.left, r.bottom + 3, rows);
    };
    showBar(path.route(0.5), [
      ['Type', () => openEdge(e), e.type, familyOf(e)[0]],
      ['Label', () => editText(e)],
      ['Reverse', () => reverseLine(e)],
      [
        'More',
        ev =>
          menuAt(ev, [
            ...[[null, 'Canvas default'], ...lineModes, ['straight', 'Straight']].map(([k, l]) => [
              l,
              () =>
                changeEdge(e, () => {
                  e.style = k || undefined;
                  delete e.bends;
                }),
              (e.style || null) === k ? '✓' : ''
            ]),
            null,
            [isDashed(e) ? 'Solid line' : 'Dashed line', () => changeEdge(e, () => (e.dashed = !isDashed(e)))],
            [e.both ? 'One arrowhead' : 'Both arrowheads', () => changeEdge(e, () => (e.both = !e.both))],
            [
              'Add a bend',
              () => {
                if (path.proxy) {
                  status('Expand the group to adjust bends.');
                  return;
                }
                let a = centerOf(path.A),
                  b = centerOf(path.B),
                  last = e.bends?.at(-1) || { x: (a.x - b.x) / 2, y: (a.y - b.y) / 2 };
                changeEdge(
                  e,
                  () =>
                    (e.bends = [...(e.bends || []), { x: last.x / 2 + (b.x - a.x) / 4, y: last.y / 2 + (b.y - a.y) / 4 - 35 }])
                );
              }
            ],
            [
              'Reset arrow',
              () =>
                changeEdge(e, () => {
                  for (let k of ['bends', 'shift', 'start', 'end', 'style', 'both', 'dashed']) delete e[k];
                })
            ]
          ])
      ],
      ['Delete', () => deleteLine(e)]
    ]);
    function handle(p, fn, title, small = false) {
      let h = svgEl('circle', {
        cx: p.x,
        cy: p.y,
        r: (small ? 4.5 : 6) / view.z,
        fill: 'white',
        stroke: '#6752be',
        'stroke-width': 1.8 / view.z,
        'pointer-events': 'all',
        cursor: 'grab'
      });
      let t = svgEl('title', {});
      t.textContent = title;
      h.append(t);
      h.onpointerdown = fn;
      h.ondblclick = v => v.stopPropagation();
      layer.append(h);
    }
    if (!path.proxy) {
      for (let k of ['from', 'to']) handle(path.route(k === 'from' ? 0 : 1), v => wire(v, null, null, e, k), 'Drag to reconnect');
      let a = centerOf(path.A),
        b = centerOf(path.B);
      if (e.bends?.length)
        e.bends.forEach((p, i) =>
          handle({ x: (a.x + b.x) / 2 + p.x, y: (a.y + b.y) / 2 + p.y }, v => bendDrag(v, e, path, i), 'Move bend', true)
        );
      else handle(path.route(0.5), v => bendDrag(v, e, path, 0), 'Drag to bend', true);
    }
  } else if (selection.size === 1 && selected && !collapsedGroup(selected)) {
    let n = nodes.find(n => n.id === selected);
    if (!n) return;
    let r = geom(n);
    arrangePorts($(n.id), n);
    const more = ev => {
      const b = ev.currentTarget.getBoundingClientRect();
      showMenu(b.left, b.bottom + 5, [
        n.answer ? ['Reveal the answer', () => revealGap(n)] : ['Turn into a gap', () => toggleGaps()],
        null,
        ['Focus on ›', () => focusMenu({ currentTarget: { getBoundingClientRect: () => b } }, n)],
        ['What if this is wrong?', () => startWhatIf(n.id)],
        ['Present up to here', () => startPresent(n.id)],
        null,
        ['Appearance…', () => appearance(n)],
        [n.locked ? 'Unpin' : 'Pin', pinSelection],
        [
          'Branch',
          () => {
            beginConnect(n.id);
            fan = true;
            status('Click destinations. Esc finishes branching.');
          }
        ],
        ...(edges.some(e => e.from === n.id) ? [['Add a step after this', () => addStep(n)]] : []),
        ...(canClose(n) ? [['Remove this step, keep the chain', () => closeStep(n)]] : []),
        ['Duplicate', duplicateSelection],
        ['Copy note', copySubgraph]
      ]);
    };
    const frame = n.argument ? frameBox(n.argument) : null;
    const top = frame && (r.y - frame.y - 36) * view.z < 85 ? frame.y : r.y;
    showBar(
      { x: r.x + r.w / 2, y: top },
      [
        [
          'Type',
          ev => {
            const b = ev.currentTarget.getBoundingClientRect();
            typeMenu(b.left, b.bottom + 5, n);
          },
          n.type,
          TYPES[n.type]
        ],
        ['Edit', () => edit(n.id)],
        ['Connect', () => beginConnect(n.id)],
        ['More', more],
        ['Delete', removeSelected]
      ],
      { ...r, h: r.h + r.y - top }
    );
  }
}
// Test visible wire segments and labels in canvas coordinates. Pan does
// not invalidate these samples. A reroute replaces the path objects.
function arrangePorts(el, n) {
  if (!el || !el.addPorts) return;
  const r = geom(n),
    z = view.z,
    unit = 1 / z,
    center = centerOf(r),
    space = 17 * unit;
  el.style.setProperty('--handle-scale', unit);
  const nearby = [];
  for (const path of paths.values()) {
    if (!path.samples) {
      const samples = [path.route(0)];
      for (let j = 1; j <= 40; j++) samples.push(path.route(j / 40));
      path.samples = samples;
      path.extent = boundsOf(samples.map(p => ({ ...p, w: 0, h: 0 })));
    }
    if (
      overlap(padRect(r, 42 * unit), padRect(path.extent, unit)) ||
      (path.label?.box && overlap(padRect(r, 42 * unit), path.label.box))
    )
      nearby.push(path);
  }
  const other = nodes
    .filter(m => m !== n && Math.abs(m.x - r.x) < r.w + (m.w || 188) + 40 * unit && !collapsedGroup(m.id))
    .map(m => geom(m));
  function clear(x, y, wires = true) {
    const radius = 13 * unit,
      area = { x: x - radius, y: y - radius, w: 2 * radius, h: 2 * radius };
    if (other.some(rect => overlap(area, rect))) return false;
    for (const path of wires ? nearby : []) {
      if (path.label?.box && overlap(area, path.label.box)) return false;
      const line = path.samples;
      for (let j = 1; j < line.length; j++) {
        const a = line[j - 1],
          b = line[j],
          dx = b.x - a.x,
          dy = b.y - a.y;
        const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)));
        if (Math.hypot(x - a.x - t * dx, y - a.y - t * dy) < radius) return false;
      }
    }
    return true;
  }
  for (const [side, port] of el.addPorts) {
    const [dx, dy] = vectors[side],
      span = ((dx ? r.h : r.w) * z) / 2 - 10;
    const x = center.x + dx * (r.w / 2 + space),
      y = center.y + dy * (r.h / 2 + space);
    const offsets = [0];
    for (let d = 24; d < span; d += 12) offsets.push(-d, d);
    if (span > 13) offsets.push(-span, span);
    const at = d => [x + (dy ? d * unit : 0), y + (dx ? d * unit : 0)];
    // Best is a free spot. If arrows fill that side, sit near a corner on top of them: adding a reason must always be possible.
    const offset = offsets.find(d => clear(...at(d))) ?? [...offsets].reverse().find(d => clear(...at(d), false));
    if (offset === undefined) {
      port.setAttribute('data-blocked', '');
      continue;
    }
    port.removeAttribute('data-blocked');
    port.style.left = x - r.x - 3 + (dy ? offset * unit : 0) + 'px';
    port.style.top = y - r.y - 1 + (dx ? offset * unit : 0) + 'px';
  }
}
function decorate(el, n) {
  hoverNote(el, n);
  el.addPorts = new Map();
  el.style.width = (n.w || 188) + 'px';
  el.style.minHeight = (n.h || 74) + 'px';
  for (const side of sides) {
    let port = document.createElement('div');
    port.className = 'port ' + side;
    port.textContent = '+';
    port.title = SIDE_ROLE[side][3] + ' · or drag to another note';
    port.style.setProperty('--role', TYPES[SIDE_ROLE[side][0]]);
    port.onpointerdown = ev => wire(ev, n.id, side);
    el.addPorts.set(side, port);
    el.append(port);
  }
  for (const corner of ['nw', 'ne', 'sw', 'se']) {
    let h = document.createElement('div');
    h.className = 'resize ' + corner;
    h.onpointerdown = ev => {
      let r = geom(n),
        before = snapshot();
      track(
        ev,
        p => {
          let left = corner.endsWith('w'),
            top = corner.startsWith('n');
          n.w = Math.round(Math.max(140, left ? r.x + r.w - p.x : p.x - r.x));
          n.h = Math.round(Math.max(74, top ? r.y + r.h - p.y : p.y - r.y));
          n.x = left ? r.x + r.w - n.w : r.x;
          el.style.width = n.w + 'px';
          el.style.minHeight = n.h + 'px';
          n.y = top ? r.y + r.h - el.offsetHeight : r.y;
          el.style.left = n.x + 'px';
          el.style.top = n.y + 'px';
          renderGroups();
          scheduleEdges();
        },
        (p, v, m) => {
          if (m) {
            undo.push(before);
            redo = [];
            render();
            after();
          }
        },
        () => restore(before)
      );
    };
    el.append(h);
  }
}
function snapDelta(list, dx, dy, alt) {
  let layer = $('guides');
  layer.replaceChildren();
  if (alt) return [dx, dy];
  if (prefs.snap) {
    let a = list[0],
      g = prefs.grid;
    return [Math.round((a.x + dx) / g) * g - a.x, Math.round((a.y + dy) / g) * g - a.y];
  }
  let boxes = [...visualGeometry()]
    .filter(([id]) => !selection.has(id) && !groups.some(g => 'proxy-' + g.id === id && g.members.some(m => selection.has(m))))
    .map(x => x[1]);
  const aligned = [dx, dy].map((delta, i) => {
    let axis = i ? 'y' : 'x',
      size = i ? 'h' : 'w',
      best = 6 / view.z,
      shift = 0,
      line;
    for (let p of list) {
      let a = geom(p.n);
      for (let r of boxes)
        for (let f of [0, 0.5, 1]) {
          let v = r[axis] + f * r[size],
            d = v - (p[axis] + delta + f * a[size]);
          if (Math.abs(d) < best) {
            best = Math.abs(d);
            shift = d;
            line = v;
          }
        }
    }
    if (line !== undefined)
      layer.append(
        svgEl('path', {
          d: i ? 'M-100000 ' + line + 'H100000' : 'M' + line + ' -100000V100000',
          stroke: '#9585ec',
          'stroke-width': 1 / view.z,
          'stroke-dasharray': '4 3'
        })
      );
    return delta + shift;
  });
  return spacingGuide(list, ...aligned, boxes);
}
function edgeFields(e) {
  const out = {};
  for (let k of ['start', 'end']) if (sides.includes(e[k])) out[k] = e[k];
  if (['straight', 'curve', 'ortho', 'gentle', 'flow', 'round', 'shared'].includes(e.style)) out.style = e.style;
  for (let k of ['both', 'dashed']) if (typeof e[k] === 'boolean') out[k] = e[k];
  const ok = p => p && Number.isFinite(p.x) && Number.isFinite(p.y);
  if (ok(e.shift)) out.shift = { x: e.shift.x, y: e.shift.y };
  if (Array.isArray(e.bends)) out.bends = e.bends.filter(ok).map(({ x, y }) => ({ x, y }));
  return out;
}
