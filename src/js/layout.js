// Load the pinned browser bundle only when requested. The canvas remains usable offline.
let dagreLoad = null;
function loadDagre() {
  if (window.dagre?.graphlib?.Graph && window.dagre.layout) return Promise.resolve(window.dagre);
  if (dagreLoad) return dagreLoad;
  dagreLoad = new Promise(resolve => {
    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/@dagrejs/dagre@1.1.8/dist/dagre.min.js';
    script.crossOrigin = 'anonymous';
    script.referrerPolicy = 'no-referrer';
    script.integrity = 'sha384-APx0Be9S9z04dTSdhLIIDbTZcU5XrIh2mdU3KlrwJ6+r/5wn/XSXNb6BBAGWZ++D';
    let done = false;
    const finish = value => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      if (!value) script.remove();
      resolve(value);
    };
    const timer = setTimeout(() => finish(null), 4500);
    script.onload = () => finish(window.dagre?.graphlib?.Graph && window.dagre.layout ? window.dagre : null);
    script.onerror = () => finish(null);
    document.head.append(script);
  }).then(value => {
    if (!value) dagreLoad = null;
    return value;
  });
  return dagreLoad;
}
function dagrePositions(engine, items, links, direction) {
  const g = new engine.graphlib.Graph({ multigraph: true });
  g.setGraph({
    rankdir: direction,
    ranker: 'network-simplex',
    acyclicer: 'greedy',
    nodesep: 64,
    ranksep: 110,
    edgesep: 24,
    marginx: 30,
    marginy: 30
  });
  g.setDefaultEdgeLabel(() => ({}));
  for (const n of items) g.setNode(n.id, { width: n.w, height: n.h });
  for (const e of links)
    g.setEdge(e.from, e.to, { weight: ['Supports', 'Leads to', 'Causes'].includes(e.type) ? 3 : 1, minlen: 1 }, e.id);
  engine.layout(g);
  return items.map(n => {
    let q = g.node(n.id);
    return { id: n.id, x: Math.round(q.x - n.w / 2), y: Math.round(q.y - n.h / 2) };
  });
}
// Offline fallback: collapse cycles into strongly connected components,
// rank the resulting DAG, then order notes by their neighboring ranks.
function fallbackPositions(items, links, direction) {
  const ids = items.map(n => n.id),
    index = new Map(ids.map((id, i) => [id, i])),
    out = ids.map(() => []),
    incoming = ids.map(() => []);
  for (const e of links) {
    let a = index.get(e.from),
      b = index.get(e.to);
    if (a !== undefined && b !== undefined) {
      out[a].push(b);
      incoming[b].push(a);
    }
  }
  let clock = 0,
    idx = ids.map(() => -1),
    low = ids.map(() => 0),
    stack = [],
    on = new Set(),
    component = ids.map(() => -1),
    groups = [];
  function visit(v) {
    idx[v] = low[v] = clock++;
    stack.push(v);
    on.add(v);
    for (const w of out[v]) {
      if (idx[w] < 0) {
        visit(w);
        low[v] = Math.min(low[v], low[w]);
      } else if (on.has(w)) low[v] = Math.min(low[v], idx[w]);
    }
    if (low[v] === idx[v]) {
      let g = [],
        w;
      do {
        w = stack.pop();
        on.delete(w);
        component[w] = groups.length;
        g.push(w);
      } while (w !== v);
      groups.push(g);
    }
  }
  ids.forEach((_, i) => {
    if (idx[i] < 0) visit(i);
  });
  const dag = groups.map(() => new Set()),
    indeg = groups.map(() => 0),
    rank = groups.map(() => 0);
  out.forEach((arr, a) =>
    arr.forEach(b => {
      let u = component[a],
        v = component[b];
      if (u !== v && !dag[u].has(v)) {
        dag[u].add(v);
        indeg[v]++;
      }
    })
  );
  let queue = indeg.map((d, i) => (d === 0 ? i : -1)).filter(i => i >= 0);
  for (let i = 0; i < queue.length; i++) {
    let u = queue[i];
    for (let v of dag[u]) {
      rank[v] = Math.max(rank[v], rank[u] + 1);
      if (--indeg[v] === 0) queue.push(v);
    }
  }
  const layers = Array.from({ length: Math.max(0, ...rank) + 1 }, () => []);
  ids.forEach((_, i) => layers[rank[component[i]]].push(i));
  let order = new Map();
  const refresh = () => layers.forEach(a => a.forEach((v, i) => order.set(v, i)));
  refresh();
  function sweep(reverse) {
    let seq = reverse ? [...layers.keys()].reverse() : [...layers.keys()];
    for (const k of seq) {
      let a = layers[k];
      const score = v => {
        let ns = (reverse ? out[v] : incoming[v]).filter(w => rank[component[w]] !== k);
        return ns.length ? ns.reduce((sum, w) => sum + (order.get(w) || 0), 0) / ns.length : order.get(v) || 0;
      };
      a.sort((a, b) => score(a) - score(b));
      refresh();
    }
  }
  for (let i = 0; i < 4; i++) {
    sweep(false);
    sweep(true);
  }
  const horizontal = direction === 'LR',
    main = n => (horizontal ? n.w : n.h),
    cross = n => (horizontal ? n.h : n.w);
  const widths = layers.map(a => Math.max(0, ...a.map(i => main(items[i])))),
    heights = layers.map(a => a.reduce((sum, i) => sum + cross(items[i]), 0) + Math.max(0, a.length - 1) * 64),
    maxCross = Math.max(0, ...heights);
  let major = 30,
    result = [];
  layers.forEach((layer, k) => {
    let minor = 30 + (maxCross - heights[k]) / 2;
    for (let i of layer) {
      let n = items[i],
        a = major + (widths[k] - main(n)) / 2,
        b = minor;
      result.push({ id: n.id, x: Math.round(horizontal ? a : b), y: Math.round(horizontal ? b : a) });
      minor += cross(n) + 64;
    }
    major += widths[k] + 110;
  });
  return result;
}

let d3Load = null;
function loadD3() {
  if (window.d3?.forceSimulation) return Promise.resolve(window.d3);
  if (d3Load) return d3Load;
  d3Load = new Promise(resolve => {
    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/d3@7.9.0/dist/d3.min.js';
    script.crossOrigin = 'anonymous';
    script.referrerPolicy = 'no-referrer';
    script.integrity = 'sha512-vc58qvvBdrDR4etbxMdlTt4GBQk1qjvyORR2nrsPsFPyrs+/u5c3+1Ct6upOgdZoIl7eq6k3a1UPDSNAQi/32A==';
    let done = false;
    const finish = value => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      if (!value) script.remove();
      resolve(value);
    };
    const timer = setTimeout(() => finish(null), 4500);
    script.onload = () => finish(window.d3?.forceSimulation ? window.d3 : null);
    script.onerror = () => finish(null);
    document.head.append(script);
  }).then(value => {
    if (!value) d3Load = null;
    return value;
  });
  return d3Load;
}
function ringLayout(items, links, mode, rootId) {
  if (!items.length) return [];
  const size = Math.max(...items.map(n => Math.hypot(n.w, n.h))) + 60,
    ids = items.map(n => n.id),
    byId = new Map(items.map(n => [n.id, n]));
  if (mode === 'circular') {
    let r = items.length === 1 ? 0 : Math.max(size, size / (2 * Math.sin(Math.PI / items.length)));
    return items.map((n, i) => {
      let a = (i * 2 * Math.PI) / items.length - Math.PI / 2;
      return { id: n.id, x: Math.round(r * Math.cos(a) - n.w / 2), y: Math.round(r * Math.sin(a) - n.h / 2) };
    });
  }
  const adj = new Map(ids.map(id => [id, new Set()])),
    inbound = new Map(ids.map(id => [id, 0]));
  for (const e of links) {
    if (adj.has(e.from) && adj.has(e.to)) {
      adj.get(e.from).add(e.to);
      adj.get(e.to).add(e.from);
      inbound.set(e.to, inbound.get(e.to) + 1);
    }
  }
  const root = byId.has(rootId) ? rootId : ids.reduce((a, b) => (adj.get(b).size > adj.get(a).size ? b : a));
  let seen = new Set([root]),
    levels = [[root]],
    q = [root],
    level = new Map([[root, 0]]);
  for (let i = 0; i < q.length; i++) {
    let a = q[i],
      k = level.get(a) + 1;
    for (let b of adj.get(a)) {
      if (seen.has(b)) continue;
      seen.add(b);
      level.set(b, k);
      (levels[k] ??= []).push(b);
      q.push(b);
    }
  }
  let disconnected = ids.filter(id => !seen.has(id));
  if (disconnected.length) levels.push(disconnected);
  let r = 0,
    result = [];
  levels.forEach((layer, k) => {
    if (k) {
      let need = layer.length > 1 ? size / (2 * Math.sin(Math.PI / layer.length)) : size;
      r = Math.max(r + size, need);
    }
    layer.forEach((id, i) => {
      let n = byId.get(id),
        angle = (i * 2 * Math.PI) / layer.length - Math.PI / 2;
      result.push({ id, x: Math.round(r * Math.cos(angle) - n.w / 2), y: Math.round(r * Math.sin(angle) - n.h / 2) });
    });
  });
  return result;
}
function relaxRectangles(positions, items, gap = 26) {
  const byId = new Map(items.map(n => [n.id, n])),
    p = positions.map(n => ({ ...n }));
  for (let pass = 0; pass < 100; pass++) {
    let changed = false;
    for (let i = 0; i < p.length; i++)
      for (let j = i + 1; j < p.length; j++) {
        let a = p[i],
          b = p[j],
          A = byId.get(a.id),
          B = byId.get(b.id),
          dx = b.x + B.w / 2 - a.x - A.w / 2,
          dy = b.y + B.h / 2 - a.y - A.h / 2,
          ox = (A.w + B.w) / 2 + gap - Math.abs(dx),
          oy = (A.h + B.h) / 2 + gap - Math.abs(dy);
        if (ox <= 0 || oy <= 0) continue;
        changed = true;
        if (ox < oy) {
          let delta = ((ox + 1) / 2) * (dx >= 0 ? 1 : -1);
          a.x -= delta;
          b.x += delta;
        } else {
          let delta = ((oy + 1) / 2) * (dy >= 0 ? 1 : -1);
          a.y -= delta;
          b.y += delta;
        }
      }
    if (!changed) break;
  }
  return p.map(n => ({ ...n, x: Math.round(n.x), y: Math.round(n.y) }));
}
function springPositions(engine, items, links) {
  if (!items.length) return [];
  const initial = ringLayout(items, links, 'circular'),
    map = new Map(initial.map(n => [n.id, n])),
    particles = items.map(n => {
      let p = map.get(n.id);
      return { id: n.id, w: n.w, h: n.h, x: p.x + n.w / 2, y: p.y + n.h / 2, vx: 0, vy: 0 };
    }),
    byId = new Map(particles.map(n => [n.id, n]));
  const distance = (a, b) => Math.max(260, Math.hypot(a.w, a.h) / 2 + Math.hypot(b.w, b.h) / 2 + 110);
  const springs = links
    .filter(e => byId.has(e.from) && byId.has(e.to))
    .map(e => ({ source: e.from, target: e.to, distance: distance(byId.get(e.from), byId.get(e.to)) }));
  if (engine) {
    const sim = engine
      .forceSimulation(particles)
      .stop()
      .force(
        'link',
        engine
          .forceLink(springs)
          .id(n => n.id)
          .distance(e => e.distance)
          .strength(0.45)
      )
      .force('charge', engine.forceManyBody().strength(-1250))
      .force(
        'collision',
        engine
          .forceCollide(n => Math.hypot(n.w, n.h) / 2 + 26)
          .strength(0.9)
          .iterations(4)
      )
      .force('x', engine.forceX(0).strength(0.035))
      .force('y', engine.forceY(0).strength(0.035));
    sim.tick(280);
  } else {
    for (let step = 0; step < 220; step++) {
      const alpha = 1 - step / 240;
      for (let i = 0; i < particles.length; i++)
        for (let j = i + 1; j < particles.length; j++) {
          let a = particles[i],
            b = particles[j],
            dx = b.x - a.x,
            dy = b.y - a.y,
            len = Math.max(1, Math.hypot(dx, dy)),
            rad = Math.hypot(a.w, a.h) / 2 + Math.hypot(b.w, b.h) / 2 + 35,
            rep = (100000 / Math.max(10000, len * len) + Math.max(0, rad - len) * 0.19) * alpha;
          let fx = (dx / len) * rep,
            fy = (dy / len) * rep;
          a.vx -= fx;
          a.vy -= fy;
          b.vx += fx;
          b.vy += fy;
        }
      for (const e of springs) {
        let a = byId.get(e.source),
          b = byId.get(e.target),
          dx = b.x - a.x,
          dy = b.y - a.y,
          len = Math.max(1, Math.hypot(dx, dy)),
          f = (len - e.distance) * 0.032 * alpha,
          fx = (dx / len) * f,
          fy = (dy / len) * f;
        a.vx += fx;
        a.vy += fy;
        b.vx -= fx;
        b.vy -= fy;
      }
      for (const n of particles) {
        n.vx = (n.vx - n.x * 0.002 * alpha) * 0.8;
        n.vy = (n.vy - n.y * 0.002 * alpha) * 0.8;
        n.x += n.vx;
        n.y += n.vy;
      }
    }
  }
  return relaxRectangles(
    particles.map(n => ({ id: n.id, x: n.x - n.w / 2, y: n.y - n.h / 2 })),
    items
  );
}
const advancedLoads = new Map();
function loadAdvanced(name, src, get, integrity) {
  const available = get();
  if (available) return Promise.resolve(available);
  if (advancedLoads.has(name)) return advancedLoads.get(name);
  const promise = new Promise(resolve => {
    let script = document.createElement('script');
    script.src = src;
    script.integrity = integrity;
    script.crossOrigin = 'anonymous';
    script.referrerPolicy = 'no-referrer';
    let done = false;
    const finish = value => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      if (!value) script.remove();
      resolve(value);
    };
    const timer = setTimeout(() => finish(null), 10000);
    script.onload = () => finish(get() || null);
    script.onerror = () => finish(null);
    document.head.append(script);
  }).then(value => {
    if (!value) advancedLoads.delete(name);
    return value;
  });
  advancedLoads.set(name, promise);
  return promise;
}
function loadELK() {
  return loadAdvanced(
    'elk',
    'https://cdn.jsdelivr.net/npm/elkjs@0.12.2/lib/elk.bundled.js',
    () => (typeof window.ELK === 'function' ? window.ELK : null),
    'sha384-G7RH8ez7kpffN3O+tRxwnt/61VCdW5K2Ul6vdYDqeTaTn4qE2hfnIQhqVgjN6eXJ'
  );
}
let vizInstance = null;
async function loadGraphviz() {
  if (vizInstance) return vizInstance;
  const lib = await loadAdvanced(
    'graphviz',
    'https://cdn.jsdelivr.net/npm/@viz-js/viz@3.11.0/lib/viz-standalone.js',
    () => (window.Viz?.instance ? window.Viz : null),
    'sha384-6ECxW8G4FmLMEr8fKkk617NsYhxb7AhsiyyT6Gey/Sru4R+lyRpVM12ekzlOD08g'
  );
  if (!lib) return null;
  try {
    vizInstance = await lib.instance();
    return vizInstance;
  } catch (err) {
    console.warn('Graphviz unavailable', err);
    return null;
  }
}
async function elkPositions(Constructor, items, links, algorithm, direction) {
  const engine = new Constructor(),
    map = new Map(items.map((n, i) => [n.id, 'n' + i]));
  const graph = {
    id: 'root',
    layoutOptions: {
      'elk.algorithm': algorithm,
      'elk.direction': direction,
      'elk.spacing.nodeNode': '72',
      'elk.layered.spacing.nodeNodeBetweenLayers': '120',
      'elk.edgeRouting': 'ORTHOGONAL',
      'elk.separateConnectedComponents': 'true'
    },
    children: items.map(n => ({ id: map.get(n.id), width: n.w, height: n.h })),
    edges: links.map((e, i) => ({ id: 'e' + i, sources: [map.get(e.from)], targets: [map.get(e.to)] }))
  };
  const result = await engine.layout(graph),
    reverse = new Map([...map].map(([a, b]) => [b, a]));
  return result.children.map(n => ({ id: reverse.get(n.id), x: Math.round(n.x), y: Math.round(n.y) }));
}
function graphvizPositions(engine, items, links, algorithm, direction) {
  const ids = new Map(items.map((n, i) => [n.id, 'n' + i])),
    reverse = new Map([...ids].map(([a, b]) => [b, a])),
    byId = new Map(items.map(n => [n.id, n]));
  let lines = [
    'digraph G {',
    'graph [rankdir=' + direction + ', nodesep=0.85, ranksep=1.55, overlap=false, sep="+26", splines=polyline, start=42];',
    'node [shape=box, fixedsize=true, label=""];'
  ];
  for (const n of items)
    lines.push(
      ids.get(n.id) + ' [width=' + Math.max(0.02, n.w / 72).toFixed(4) + ', height=' + Math.max(0.02, n.h / 72).toFixed(4) + '];'
    );
  for (const e of links) lines.push(ids.get(e.from) + ' -> ' + ids.get(e.to) + ';');
  lines.push('}');
  const out = engine.renderJSON(lines.join('\n'), { engine: algorithm });
  const bounds = String(out.bb || '')
      .split(',')
      .map(Number),
    maxY = Number.isFinite(bounds[3]) ? bounds[3] : 0;
  return (out.objects || [])
    .filter(n => reverse.has(n.name))
    .map(n => {
      let id = reverse.get(n.name),
        item = byId.get(id),
        [x, y] = String(n.pos || '')
          .split(',')
          .map(Number);
      return { id, x: Math.round(x - item.w / 2), y: Math.round(maxY - y - item.h / 2) };
    });
}

async function autoLayout(direction, preview = false, scope = null) {
  if (scope === null && argumentNames().length && !preview) {
    layoutMenu(120, 70);
    return;
  }
  const btn = $('layout');
  if (preview) {
    if (!nodes.length || btn.disabled) return;
  } else {
    finishEdit();
    if (depth < 2) setDepth(2, false);
    if (!nodes.length) {
      status('Add notes or import a topology first.');
      return;
    }
    if (btn.disabled) return;
    if (
      prepared?.mode === direction &&
      prepared.scope === scope &&
      prepared.before === snapshot() &&
      prepared.selected === selected
    ) {
      const plan = prepared;
      prepared = null;
      applyPlan(plan);
      return;
    }
    btn.disabled = true;
    status('Arranging notes…');
  }
  try {
    let mode = direction,
      engine = null,
      engineName = '',
      fallback = '';
    if (mode === 'LR' || mode === 'TB') {
      engine = await loadDagre();
      engineName = 'Dagre';
      fallback = mode;
    } else if (mode === 'spring') {
      engine = await loadD3();
      engineName = 'D3';
      fallback = 'spring';
    } else if (mode.startsWith('elk:')) {
      engine = await loadELK();
      engineName = 'ELK';
      fallback = mode.includes('stress') ? 'spring' : mode.endsWith(':DOWN') ? 'TB' : 'LR';
    } else if (mode.startsWith('gv:')) {
      engine = await loadGraphviz();
      engineName = 'Graphviz';
      fallback = mode.includes(':dot:')
        ? mode.endsWith(':TB')
          ? 'TB'
          : 'LR'
        : mode.includes(':circo:')
          ? 'circular'
          : mode.includes(':twopi:')
            ? 'radial'
            : 'spring';
    }
    if (!preview) finishEdit();
    if (!nodes.length) {
      if (!preview) status('No notes to arrange.');
      return;
    }
    const before = snapshot(),
      pool = scope === null ? nodes : nodes.filter(n => (n.argument || '') === scope),
      ids = new Set(pool.map(n => n.id)),
      links = edges.filter(e => ids.has(e.from) && ids.has(e.to)),
      items = pool.map(n => ({ id: n.id, ...geom(n) }));
    let positions,
      usedCDN = false;
    if (engine) {
      try {
        if (mode === 'LR' || mode === 'TB') positions = dagrePositions(engine, items, links, mode);
        else if (mode === 'spring') positions = springPositions(engine, items, links);
        else if (mode.startsWith('elk:')) {
          let [, alg, dir] = mode.split(':');
          positions = await elkPositions(engine, items, links, alg, dir);
        } else if (mode.startsWith('gv:')) {
          let [, alg, dir] = mode.split(':');
          positions = graphvizPositions(engine, items, links, alg, dir);
        }
        usedCDN = true;
      } catch (err) {
        console.warn(engineName + ' layout failed; using local fallback.', err);
      }
    }
    if (snapshot() !== before) {
      if (!preview) status('Canvas changed during layout. Choose Layout again.');
      return;
    }
    if (
      !positions ||
      positions.length !== items.length ||
      positions.some(p => !Number.isFinite(p.x) || !Number.isFinite(p.y)) ||
      new Set(positions.map(p => p.id)).size !== items.length ||
      positions.some(p => !items.some(n => n.id === p.id))
    ) {
      let local = fallback || mode;
      if (local === 'LR' || local === 'TB') positions = fallbackPositions(items, links, local);
      else if (local === 'spring') positions = springPositions(null, items, links);
      else if (local === 'sides') positions = sidePositions(items, links);
      else positions = ringLayout(items, links, local, selected);
      usedCDN = false;
    }
    if (mode.startsWith('gv:') || mode.startsWith('elk:')) positions = relaxRectangles(positions, items, 32);
    if (scope !== null) {
      const dx = Math.min(...items.map(r => r.x)) - Math.min(...positions.map(r => r.x)),
        dy = Math.min(...items.map(r => r.y)) - Math.min(...positions.map(r => r.y));
      positions = positions.map(p => ({ ...p, x: p.x + dx, y: p.y + dy }));
    }
    const plan = { scope, mode, items, positions, before, selected, engineName, usedCDN };
    if (preview) return plan;
    applyPlan(plan);
  } catch (err) {
    if (!preview) status('Could not arrange notes.');
    console.error(err);
  } finally {
    if (!preview) btn.disabled = false;
  }
}
function applyPlan({ scope, items, positions, usedCDN, engineName, mode }) {
  commit();
  sideView = mode === 'sides' ? { scope } : null;
  // Arrows keep their style, but let go of sides chosen for the old positions.
  const inside = new Set(items.map(n => n.id));
  for (const e of edges)
    if (inside.has(e.from) && inside.has(e.to)) {
      delete e.start;
      delete e.end;
      if (mode === 'sides') {
        delete e.bends;
        delete e.shift;
      }
    }
  groups.filter(g => g.members.some(id => items.some(n => n.id === id))).forEach(g => (g.collapsed = false));
  render();
  animateLayout(items, positions, scope);
  status(
    usedCDN
      ? engineName + ' layout applied.'
      : engineName
        ? engineName + ' unavailable; local layout applied.'
        : 'Layout applied.'
  );
}
function setLabels(mode) {
  labelMode = mode;
  drawEdges();
  persist();
  status(mode === 'none' ? 'Relationship labels hidden.' : 'Relationship labels updated.');
}
const lineModes = [
  ['shared', 'Shared branches + S-curves'],
  ['flow', 'Flowing S-curves'],
  ['gentle', 'Gentle curves'],
  ['round', 'Rounded elbows']
];
function modeOf(m) {
  return m === 'orthogonal' ? 'round' : lineModes.some(([k]) => k === m) ? m : 'shared';
}
function effective(e) {
  return e.style === 'curve' ? 'flow' : e.style === 'ortho' ? 'round' : e.style || connectorMode;
}
function setConnectors(m) {
  commit();
  connectorMode = modeOf(m);
  render();
  after();
  status(lineModes.find(([k]) => k === connectorMode)[1] + ' · custom arrows preserved');
}
function connectorMenu(x, y) {
  showMenu(x, y, [
    ...lineModes.map(([k, l]) => [l, () => setConnectors(k), connectorMode === k ? '✓' : '']),
    null,
    [
      'Use default on all arrows',
      () => {
        commit();
        edges.forEach(e => {
          delete e.style;
          delete e.bends;
        });
        render();
        after();
      }
    ]
  ]);
}
const vectors = { left: [-1, 0], right: [1, 0], top: [0, -1], bottom: [0, 1] };
function along(p, side, len) {
  let [x, y] = vectors[side];
  return { x: p.x + x * len, y: p.y + y * len };
}
function faces(e, A, B) {
  let a = centerOf(A),
    b = centerOf(B),
    dx = b.x - a.x,
    dy = b.y - a.y,
    h = Math.abs(dx) - (A.w + B.w) / 2,
    v = Math.abs(dy) - (A.h + B.h) / 2;
  let hor = h > 24 || h >= v,
    side = hor ? (dx >= 0 ? 'right' : 'left') : dy >= 0 ? 'bottom' : 'top';
  return [e.start || side, e.end || { right: 'left', left: 'right', bottom: 'top', top: 'bottom' }[side]];
}
function junctions(es, geo) {
  let bins = new Map(),
    result = new Map();
  for (let e of es) {
    if (effective(e) !== 'shared' || e.bends?.length || e.both) continue;
    let A = geo.get(e.from),
      B = geo.get(e.to);
    if (!A || !B) continue;
    let [s, t] = faces(e, A, B),
      a = pin(A, s),
      b = pin(B, t, 4),
      [x, y] = vectors[s],
      gap = (b.x - a.x) * x + (b.y - a.y) * y;
    if (gap < 35) continue;
    let k = e.from + '|' + s;
    let bin = bins.get(k) || [];
    bin.push({ e, a, s, gap });
    bins.set(k, bin);
  }
  for (let bin of bins.values()) {
    if (bin.length < 2) continue;
    let { a, s, e } = bin[0],
      j = along(a, s, Math.min(84, Math.min(...bin.map(n => n.gap)) * 0.32));
    if ([...geo].some(([id, r]) => id !== e.from && segmentHits(a, j, padRect(r, 7)))) continue;
    for (let v of bin) result.set(v.e.id, j);
  }
  return result;
}
const xy = p => p.x + ' ' + p.y;
function softened(pts, radius = 20) {
  let samples = [pts[0]],
    d = 'M' + xy(pts[0]);
  for (let i = 1; i < pts.length - 1; i++) {
    let a = pts[i - 1],
      b = pts[i],
      c = pts[i + 1],
      u = dist(a, b),
      v = dist(c, b),
      r = Math.min(radius, 0.46 * u, 0.46 * v);
    if (!r) continue;
    let l = { x: b.x + ((a.x - b.x) * r) / u, y: b.y + ((a.y - b.y) * r) / u },
      h = { x: b.x + ((c.x - b.x) * r) / v, y: b.y + ((c.y - b.y) * r) / v };
    d += ' L' + xy(l) + ' Q' + xy(b) + ' ' + xy(h);
    samples.push(l);
    for (let j = 1; j <= 12; j++) {
      let t = j / 12,
        f = 1 - t;
      samples.push({ x: f * f * l.x + 2 * f * t * b.x + t * t * h.x, y: f * f * l.y + 2 * f * t * b.y + t * t * h.y });
    }
  }
  samples.push(pts.at(-1));
  return { d: d + ' L' + xy(pts.at(-1)), route: polylineSampler(samples), samples };
}
function flowing(e, A, B, others, junction, offset) {
  let mode = effective(e),
    [s, t] = faces(e, A, B),
    a = pin(A, s),
    b = pin(B, t, 4),
    p = junction || a;
  let rects = [A, B, ...others.map(r => padRect(r, 3))];
  const safe = pts => !pts.some((q, i) => i && rects.some(r => segmentHits(pts[i - 1], q, r)));
  if (e.bends?.length) {
    let u = centerOf(A),
      v = centerOf(B);
    return softened([a, ...e.bends.map(q => ({ x: (u.x + v.x) / 2 + q.x, y: (u.y + v.y) / 2 + q.y })), b], 26);
  }
  if (mode === 'straight' && safe([a, b])) return softened([a, b]);
  if (mode !== 'round' && mode !== 'straight') {
    let span = Math.abs(vectors[s][0] ? b.x - p.x : b.y - p.y),
      pull = Math.max(14, span * (mode === 'gentle' ? 0.21 : 0.74));
    let c = along(p, s, pull),
      h = along(b, t, pull);
    if (offset) {
      let key = vectors[s][0] ? 'y' : 'x';
      c[key] += offset * 2;
      h[key] += offset * 2;
    }
    const arr = [a];
    if (junction) arr.push(p);
    for (let i = 1; i <= 40; i++) {
      let u = i / 40,
        v = 1 - u;
      let at = k => v ** 3 * p[k] + 3 * v * v * u * c[k] + 3 * v * u * u * h[k] + u ** 3 * b[k];
      arr.push({ x: at('x'), y: at('y') });
    }
    if (safe(arr))
      return {
        d: 'M' + xy(a) + (junction ? ' L' + xy(p) : '') + ' C' + xy(c) + ' ' + xy(h) + ' ' + xy(b),
        route: polylineSampler(arr),
        junction,
        samples: arr
      };
  }
  if (mode === 'round' && !offset) {
    let key = vectors[s][0] ? 'x' : 'y',
      m = (a[key] + b[key]) / 2;
    let path = softened(simplifyRoute([a, { ...a, [key]: m }, { ...b, [key]: m }, b]), 24);
    if (safe(path.samples)) return path;
  }
  let pts = obstacleRoute(A, B, others, offset, e.start, e.end) || obstacleRoute(A, B, others, offset);
  if (!pts) return softened([a, b]);
  for (let r of [24, 12, 5, 1]) {
    let q = softened(pts, r);
    if (safe(q.samples)) return q;
  }
  return { d: pts.map((p, i) => (i ? 'L' : 'M') + xy(p)).join(' '), route: polylineSampler(pts), samples: pts };
}
function layoutMenu(x, y, scope = null) {
  if (scope === null && argumentNames().length) {
    let names = [...new Set(nodes.map(n => n.argument || ''))];
    if (names.length > 1) {
      showMenu(
        x,
        y,
        names.map(name => [name || 'Unframed notes', () => layoutMenu(x, y, name), '›'])
      );
      return;
    }
    scope = names[0];
  }
  const back = ['‹ Back', () => layoutMenu(x, y, scope)];
  showMenu(x, y, [
    ['Left to right', () => autoLayout('LR', false, scope), null, null, 'LR', scope],
    ['Top to bottom', () => autoLayout('TB', false, scope), null, null, 'TB', scope],
    ['Two sides · for and against', () => autoLayout('sides', false, scope), null, null, 'sides', scope],
    null,
    ['Change the structure, keep my words…', () => openReshape(scope)],
    [
      'Other layouts ›',
      () =>
        showMenu(x, y, [
          back,
          null,
          ['Spring · force-directed', () => autoLayout('spring', false, scope), null, null, 'spring', scope],
          ['Radial · selected note as center', () => autoLayout('radial', false, scope), null, null, 'radial', scope],
          ['Circular', () => autoLayout('circular', false, scope), null, null, 'circular', scope],
          null,
          ['ELK layouts ›', () => elkMenu(x, y, scope)],
          ['Graphviz layouts ›', () => graphvizMenu(x, y, scope)]
        ])
    ],
    ['Arrow shape ›', () => connectorMenu(x, y)],
    [
      'Link labels ›',
      () =>
        showMenu(x, y, [
          back,
          null,
          ['Only when needed', () => setLabels('smart'), labelMode === 'smart' ? '✓' : ''],
          ['Always', () => setLabels('all'), labelMode === 'all' ? '✓' : ''],
          ['Never', () => setLabels('none'), labelMode === 'none' ? '✓' : '']
        ])
    ]
  ]);
}
function elkMenu(x, y, scope) {
  showMenu(x, y, [
    ['‹ Back', () => layoutMenu(x, y, scope)],
    null,
    ['Layered · horizontal', () => autoLayout('elk:layered:RIGHT', false, scope), null, null, 'elk:layered:RIGHT', scope],
    ['Layered · vertical', () => autoLayout('elk:layered:DOWN', false, scope), null, null, 'elk:layered:DOWN', scope],
    ['Stress majorization', () => autoLayout('elk:stress:RIGHT', false, scope), null, null, 'elk:stress:RIGHT', scope],
    ['Tree · vertical', () => autoLayout('elk:mrtree:DOWN', false, scope), null, null, 'elk:mrtree:DOWN', scope],
    ['Force-directed', () => autoLayout('elk:force:RIGHT', false, scope), null, null, 'elk:force:RIGHT', scope]
  ]);
}
function graphvizMenu(x, y, scope) {
  showMenu(x, y, [
    ['‹ Back', () => layoutMenu(x, y, scope)],
    null,
    ['DOT · horizontal hierarchy', () => autoLayout('gv:dot:LR', false, scope), null, null, 'gv:dot:LR', scope],
    ['DOT · vertical hierarchy', () => autoLayout('gv:dot:TB', false, scope), null, null, 'gv:dot:TB', scope],
    ['Neato · spring model', () => autoLayout('gv:neato:LR', false, scope), null, null, 'gv:neato:LR', scope],
    ['FDP · force-directed', () => autoLayout('gv:fdp:LR', false, scope), null, null, 'gv:fdp:LR', scope],
    ['SFDP · scalable force-directed', () => autoLayout('gv:sfdp:LR', false, scope), null, null, 'gv:sfdp:LR', scope],
    ['Twopi · radial', () => autoLayout('gv:twopi:LR', false, scope), null, null, 'gv:twopi:LR', scope],
    ['Circo · circular', () => autoLayout('gv:circo:LR', false, scope), null, null, 'gv:circo:LR', scope]
  ]);
}
$('layout').onclick = e => {
  const b = e.currentTarget.getBoundingClientRect();
  layoutMenu(b.left, b.bottom + 4);
};
