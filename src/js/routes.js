// Label candidates follow the edge, with collision checks against note rectangles
// and other labels. Edges remain editable by right-click or double-click.
let labelMode = 'smart',
  connectorMode = 'shared';
function overlap(a, b) {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}
function labelPlacement(route, width, height, obstacles, placed) {
  const offsets = [12, -12, 25, -25, 40, -40, 58, -58],
    ts = [0.5, 0.38, 0.62, 0.26, 0.74, 0.15, 0.85];
  let best = null;
  for (const t of ts) {
    let p = route(t),
      a = route(Math.max(0, t - 0.02)),
      b = route(Math.min(1, t + 0.02)),
      len = Math.hypot(b.x - a.x, b.y - a.y) || 1,
      nx = -(b.y - a.y) / len,
      ny = (b.x - a.x) / len;
    for (const o of offsets) {
      let x = p.x + nx * o,
        y = p.y + ny * o,
        box = { x: x - width / 2, y: y - height / 2, w: width, h: height },
        score =
          obstacles.filter(r => overlap(box, r)).length * 10000 +
          placed.filter(r => overlap(box, r)).length * 1000 +
          Math.abs(t - 0.5) * 60 +
          Math.abs(o);
      if (!best || score < best.score) best = { x, y, box, score };
      if (score === 12) return best;
    }
  }
  return best;
}
// Route around padded note rectangles. Direct edges are used when clear;
// blocked or orthogonal edges use an obstacle-aware rectilinear A* search.
function padRect(r, p) {
  return { x: r.x - p, y: r.y - p, w: r.w + p * 2, h: r.h + p * 2 };
}
function segmentHits(a, b, r) {
  // Liang-Barsky clipping against a slightly inset rectangle: paths along
  // an expanded obstacle's boundary are allowed, but crossing its interior isn't.
  const eps = 1e-6,
    l = r.x + eps,
    t = r.y + eps,
    rr = r.x + r.w - eps,
    bb = r.y + r.h - eps;
  if (l >= rr || t >= bb) return false;
  let lo = 0,
    hi = 1,
    dx = b.x - a.x,
    dy = b.y - a.y;
  for (const [p, q] of [
    [-dx, a.x - l],
    [dx, rr - a.x],
    [-dy, a.y - t],
    [dy, bb - a.y]
  ]) {
    if (Math.abs(p) < 1e-12) {
      if (q < 0) return false;
      continue;
    }
    let u = q / p;
    if (p < 0) {
      if (u > hi) return false;
      lo = Math.max(lo, u);
    } else {
      if (u < lo) return false;
      hi = Math.min(hi, u);
    }
  }
  return hi >= lo;
}
function rectanglePort(r, side, pad, offset = 0, gap = 0) {
  const ox = Math.max(-r.w / 2 + 14, Math.min(r.w / 2 - 14, offset)),
    oy = Math.max(-r.h / 2 + 14, Math.min(r.h / 2 - 14, offset));
  const cx = r.x + r.w / 2,
    cy = r.y + r.h / 2;
  if (side === 0) return { a: { x: r.x - gap, y: cy + oy }, b: { x: r.x - pad, y: cy + oy }, dir: 1 };
  if (side === 1) return { a: { x: r.x + r.w + gap, y: cy + oy }, b: { x: r.x + r.w + pad, y: cy + oy }, dir: 1 };
  if (side === 2) return { a: { x: cx + ox, y: r.y - gap }, b: { x: cx + ox, y: r.y - pad }, dir: 2 };
  return { a: { x: cx + ox, y: r.y + r.h + gap }, b: { x: cx + ox, y: r.y + r.h + pad }, dir: 2 };
}
function simplifyRoute(points) {
  const result = [];
  for (const p of points) {
    let prev = result[result.length - 1];
    if (prev && Math.hypot(p.x - prev.x, p.y - prev.y) < 1e-6) continue;
    if (result.length >= 2) {
      let a = result[result.length - 2],
        b = prev,
        dx = b.x - a.x,
        dy = b.y - a.y,
        ex = p.x - b.x,
        ey = p.y - b.y;
      if (Math.abs(dx * ey - dy * ex) < 1e-6 && dx * ex + dy * ey >= 0) result.pop();
    }
    result.push(p);
  }
  return result;
}
function polylineSampler(points) {
  const lengths = [0];
  for (let i = 1; i < points.length; i++)
    lengths.push(lengths[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y));
  let total = lengths[lengths.length - 1] || 1;
  return t => {
    const target = Math.max(0, Math.min(1, t)) * total;
    let i = 1;
    while (i < lengths.length - 1 && lengths[i] < target) i++;
    let a = points[i - 1],
      b = points[i] || a,
      u = (target - lengths[i - 1]) / Math.max(1e-9, lengths[i] - lengths[i - 1] || 1);
    return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u };
  };
}
function obstacleRoute(A, B, others, offset = 0, start, end) {
  // Use progressively smaller clearance if two cards have only a narrow gap.
  for (const pad of [12, 5, 1]) {
    let rects = [padRect(A, pad), padRect(B, pad), ...others.map(r => padRect(r, pad))];
    let source = (start ? [sides.indexOf(start)] : [0, 1, 2, 3]).map(i => rectanglePort(A, i, pad, offset)),
      target = (end ? [sides.indexOf(end)] : [0, 1, 2, 3]).map(i => rectanglePort(B, i, pad, offset, Math.min(4, pad)));
    source = source.filter(p => rects.slice(1).every(r => !segmentHits(p.a, p.b, r)));
    target = target.filter(p => rects.filter((_, i) => i !== 1).every(r => !segmentHits(p.a, p.b, r)));
    if (!source.length || !target.length) continue;
    const xs = new Set(),
      ys = new Set();
    for (const r of rects) {
      xs.add(r.x);
      xs.add(r.x + r.w);
      ys.add(r.y);
      ys.add(r.y + r.h);
    }
    for (const p of [...source, ...target]) {
      xs.add(p.b.x);
      ys.add(p.b.y);
    }
    let X = [...xs].sort((a, b) => a - b),
      Y = [...ys].sort((a, b) => a - b);
    X = [X[0] - 30, ...X, X[X.length - 1] + 30];
    Y = [Y[0] - 30, ...Y, Y[Y.length - 1] + 30];
    const nx = X.length,
      ny = Y.length,
      xi = new Map(X.map((v, i) => [v, i])),
      yi = new Map(Y.map((v, i) => [v, i]));
    const pid = p => yi.get(p.y) * nx + xi.get(p.x),
      point = id => ({ x: X[id % nx], y: Y[Math.floor(id / nx)] });
    const ends = new Map(target.map(p => [pid(p.b), p]));
    const heap = [],
      push = item => {
        heap.push(item);
        let i = heap.length - 1;
        while (i) {
          let p = (i - 1) >> 1;
          if (heap[p].f <= item.f) break;
          heap[i] = heap[p];
          i = p;
        }
        heap[i] = item;
      },
      pop = () => {
        let top = heap[0],
          last = heap.pop();
        if (heap.length) {
          let i = 0;
          while (true) {
            let c = i * 2 + 1;
            if (c >= heap.length) break;
            if (c + 1 < heap.length && heap[c + 1].f < heap[c].f) c++;
            if (heap[c].f >= last.f) break;
            heap[i] = heap[c];
            i = c;
          }
          heap[i] = last;
        }
        return top;
      };
    const cost = new Map(),
      prev = new Map(),
      starts = new Map(),
      checked = new Map(),
      heuristic = p => Math.min(...target.map(t => Math.abs(p.x - t.b.x) + Math.abs(p.y - t.b.y)));
    for (const s of source) {
      let id = pid(s.b),
        key = id * 3 + s.dir,
        dist = Math.hypot(s.a.x - s.b.x, s.a.y - s.b.y);
      if (dist < (cost.get(key) ?? Infinity)) {
        cost.set(key, dist);
        starts.set(key, s);
        push({ key, id, dir: s.dir, g: dist, f: dist + heuristic(s.b) });
      }
    }
    let found = null,
      visits = 0;
    while (heap.length && visits++ < Math.min(600000, nx * ny * 9)) {
      const cur = pop();
      if (cur.g !== cost.get(cur.key)) continue;
      if (ends.has(cur.id)) {
        found = cur;
        break;
      }
      let ix = cur.id % nx,
        iy = Math.floor(cur.id / nx),
        a = point(cur.id);
      for (const [x, y, dir] of [
        [ix - 1, iy, 1],
        [ix + 1, iy, 1],
        [ix, iy - 1, 2],
        [ix, iy + 1, 2]
      ]) {
        if (x < 0 || x >= nx || y < 0 || y >= ny) continue;
        let id = y * nx + x,
          b = point(id),
          pair = Math.min(id, cur.id) + ':' + Math.max(id, cur.id),
          clear = checked.get(pair);
        if (clear === undefined) {
          clear = !rects.some(r => segmentHits(a, b, r));
          checked.set(pair, clear);
        }
        if (!clear) continue;
        let key = id * 3 + dir,
          g = cur.g + Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + (cur.dir !== dir ? 24 : 0);
        if (g >= (cost.get(key) ?? Infinity)) continue;
        cost.set(key, g);
        prev.set(key, cur.key);
        push({ key, id, dir, g, f: g + heuristic(b) });
      }
    }
    if (found) {
      let path = [],
        key = found.key;
      while (key !== undefined) {
        path.push(point(Math.floor(key / 3)));
        let parent = prev.get(key);
        if (parent === undefined) break;
        key = parent;
      }
      let initial = starts.get(key),
        end = ends.get(found.id);
      if (initial && end) {
        path.reverse();
        return simplifyRoute([initial.a, ...path, end.a]);
      }
    }
  }
  return null;
}
// Safari cannot let an arrowhead borrow its line's colour, so every colour gets an arrowhead of its own.
function arrowMarker(color) {
  const mark = svgEl('marker', {
    id: 'arrow-' + color.replace(/\W/g, ''),
    viewBox: '0 0 10 10',
    refX: 9,
    refY: 5,
    markerWidth: 7,
    markerHeight: 7,
    orient: 'auto-start-reverse'
  });
  mark.append(
    svgEl('path', {
      d: 'M1.5 1.5L8.5 5L1.5 8.5',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      fill: 'none',
      stroke: color,
      'stroke-width': 1.5
    })
  );
  return mark;
}
function arrow(color) {
  const mark = arrowMarker(color);
  if (!$(mark.id)) $('arrows').append(mark);
  return 'url(#' + mark.id + ')';
}
function drawEdges() {
  hoverEdge = null;
  paths.clear();
  const svg = $('edges');
  svg.replaceChildren();
  const geometry = visualGeometry(),
    shownEdges = visualEdges(),
    obstacles = [...geometry.values()].map(n => ({ x: n.x - 7, y: n.y - 7, w: n.w + 14, h: n.h + 14 })),
    placed = [],
    pending = [],
    groups = new Map();
  for (const e of shownEdges) {
    let key = [e.from, e.to].sort().join('|');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(e);
  }
  const joins = junctions(shownEdges, geometry),
    dots = new Map();
  for (const e of shownEdges) {
    const A = geometry.get(e.from),
      B = geometry.get(e.to);
    if (!A || !B) continue;
    const peers = groups.get([e.from, e.to].sort().join('|')),
      offset = (peers.indexOf(e) - (peers.length - 1) / 2) * 14;
    const others = [...geometry.entries()].filter(([id]) => id !== e.from && id !== e.to).map(([, r]) => r);
    const proxy = e.from !== e.original.from || e.to !== e.original.to;
    const { d, route, junction } = flowing(
      proxy ? { ...e, start: null, end: null, bends: null } : e,
      A,
      B,
      others,
      joins.get(e.id),
      offset
    );
    if (junction) dots.set(junction, (dots.get(junction) || 0) + 1);
    const active = picked === e.id,
      color = familyOf(e)[0];
    paths.set(e.id, { A, B, route, proxy });
    let hit = svgEl('path', {
      d,
      stroke: 'transparent',
      'stroke-width': Math.max(16, 17 / view.z),
      fill: 'none',
      class: 'edgehit'
    });
    const bind = el => {
      el.onpointerdown = v => {
        if (v.button !== 0) return;
        v.stopPropagation();
        if (el === hit) {
          if (picked !== e.id) selectLine(e.original);
          else if (v.detail >= 2) editText(e.original);
        } else if (v.detail >= 2) editText(e.original);
        else labelDrag(v, e.original);
      };
      el.addEventListener('contextmenu', ev => {
        ev.preventDefault();
        ev.stopPropagation();
        edgeMenu(ev, e.original);
      });
      el.addEventListener('dblclick', ev => {
        ev.stopPropagation();
        editText(e.original);
      });
    };
    hit.onpointerenter = () => {
      if (prefs.trace && !drag && !gesture) {
        hoverEdge = e.id;
        highlight();
      }
    };
    hit.onpointerleave = () => {
      if (hoverEdge === e.id) {
        hoverEdge = null;
        highlight();
      }
    };
    bind(hit);
    let ink = svgEl('path', {
      d,
      stroke: color,
      'stroke-width': active ? 3.2 : 1.9,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      fill: 'none',
      'marker-end': arrow(color),
      'marker-start': e.both ? arrow(color) : 'none',
      'stroke-dasharray': dashOf(e),
      'pointer-events': 'none'
    });
    svg.append(hit, ink);
    Object.assign(paths.get(e.id), { ink, color });
    if (dropLine?.id === e.id) {
      ink.setAttribute('stroke', '#26a584');
      ink.setAttribute('marker-end', arrow('#26a584'));
      ink.setAttribute('stroke-width', 4);
    }
    let mid = route(0.5);
    if (e.type === 'Requires') {
      let lo = route(0.48),
        hi = route(0.52),
        norm = Math.hypot(hi.x - lo.x, hi.y - lo.y) || 1,
        tx = (-(hi.y - lo.y) / norm) * 6,
        ty = ((hi.x - lo.x) / norm) * 6;
      svg.append(
        svgEl('line', { x1: mid.x + tx, y1: mid.y + ty, x2: mid.x - tx, y2: mid.y - ty, stroke: color, 'stroke-width': 1.5 })
      );
    }
    let label = e.label || (e.type === 'Supports' ? (labelMode === 'all' ? 'Supports' : '') : e.type);
    if (label && labelMode !== 'none') pending.push({ label, route, color, bind, e });
  }
  for (let [p, n] of dots)
    if (n > 1) svg.append(svgEl('circle', { cx: p.x, cy: p.y, r: 3.2, fill: '#81799c', 'pointer-events': 'none' }));
  for (const { label, route, color, bind, e } of pending) {
    let tx = svgEl('text', {
      'font-size': 12.5,
      'font-weight': 600,
      'font-family': 'Inter,system-ui,sans-serif',
      'text-anchor': 'middle',
      'dominant-baseline': 'central',
      fill: color,
      'pointer-events': 'none'
    });
    tx.textContent = label;
    svg.append(tx);
    let width = 0;
    try {
      width = tx.getComputedTextLength();
    } catch {}
    width = Math.max(width, label.length * 6) + 14;
    let p = labelPlacement(route, width, 22, obstacles, placed);
    if (!p) continue;
    if (e.shift) {
      let m = route(0.5);
      p.x = m.x + e.shift.x;
      p.y = m.y + e.shift.y;
      p.box.x = p.x - width / 2;
      p.box.y = p.y - 11;
    }
    paths.get(e.id).label = p;
    placed.push(p.box);
    const bg = svgEl('rect', {
      x: p.box.x,
      y: p.box.y,
      width: p.box.w,
      height: p.box.h,
      rx: 4,
      fill: '#fafaf9',
      stroke: '#ecece8',
      'stroke-width': 0.7,
      'pointer-events': 'all',
      cursor: 'pointer',
      class: 'edgehit'
    });
    paths.get(e.id).tags = [bg, tx];
    bind(bg);
    svg.insertBefore(bg, tx);
    tx.setAttribute('x', p.x);
    tx.setAttribute('y', p.y);
  }
  highlight();
  contextUI();
}
let edgeFrame = 0;
function scheduleEdges() {
  if (!edgeFrame)
    edgeFrame = requestAnimationFrame(() => {
      edgeFrame = 0;
      drawEdges();
    });
}
