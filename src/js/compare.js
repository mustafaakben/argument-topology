// ---- Compare: another map or an earlier version laid over this one. Nothing changes unless you choose "Add". ----
let cmp = null;
const plain = t =>
  String(t || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
function likeness(a, b) {
  const A = new Set(plain(a).split(' ').filter(Boolean)),
    B = new Set(plain(b).split(' ').filter(Boolean));
  if (!A.size || !B.size) return 0;
  let same = 0;
  for (const w of A) if (B.has(w)) same++;
  return (2 * same) / (A.size + B.size);
}
function matchMaps(mine, other, forced = new Map()) {
  const pairs = new Map(),
    used = new Set(),
    link = (o, m) => {
      pairs.set(o.id, m.id);
      used.add(m.id);
    },
    free = o => !pairs.has(o.id),
    byId = new Map(mine.map(n => [n.id, n]));
  for (const o of other) {
    const m = byId.get(forced.get(o.id));
    if (m && !used.has(m.id)) link(o, m);
  }
  for (const o of other) {
    const m = byId.get(o.id);
    if (free(o) && m && !used.has(m.id) && plain(o.text) && plain(o.text) === plain(m.text)) link(o, m);
  }
  // IDs like "n4" repeat in unrelated maps, so they only count once the two maps clearly share an origin.
  const shared = pairs.size >= 2;
  for (const o of other)
    if (free(o) && plain(o.text)) {
      const m = mine.find(m => !used.has(m.id) && plain(m.text) === plain(o.text));
      if (m) link(o, m);
    }
  if (shared)
    for (const o of other) {
      const m = byId.get(o.id);
      if (
        free(o) &&
        m &&
        !used.has(m.id) &&
        (!plain(o.text) || !plain(m.text) ? o.type === m.type : likeness(o.text, m.text) >= 0.2)
      )
        link(o, m);
    }
  const near = [];
  for (const o of other)
    if (free(o))
      for (const m of mine)
        if (!used.has(m.id)) {
          const s = likeness(o.text, m.text);
          if (s >= 0.6) near.push([s, o, m]);
        }
  near.sort((a, b) => b[0] - a[0]);
  for (const [, o, m] of near) if (free(o) && !used.has(m.id)) link(o, m);
  return pairs;
}
function wordDiff(a, b) {
  const A = a.split(/\s+/).filter(Boolean).slice(0, 300),
    B = b.split(/\s+/).filter(Boolean).slice(0, 300),
    L = Array.from({ length: A.length + 1 }, () => new Uint16Array(B.length + 1));
  for (let i = A.length - 1; i >= 0; i--)
    for (let j = B.length - 1; j >= 0; j--) L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const out = [];
  let i = 0,
    j = 0;
  const put = (k, w) => {
    if (out.at(-1)?.[0] === k) out.at(-1)[1] += ' ' + w;
    else out.push([k, w]);
  };
  while (i < A.length || j < B.length) {
    if (i < A.length && j < B.length && A[i] === B[j]) {
      put('same', A[i]);
      i++;
      j++;
    } else if (j >= B.length || (i < A.length && L[i + 1][j] >= L[i][j + 1])) put('del', A[i++]);
    else put('ins', B[j++]);
  }
  return out;
}
function compareMaps() {
  const other = cmp.map,
    pairs = matchMaps(nodes, other.nodes, cmp.forced),
    back = new Map([...pairs].map(([o, m]) => [m, o])),
    byId = new Map(nodes.map(n => [n.id, n])),
    there = new Map(other.nodes.map(n => [n.id, n]));
  const changed = [],
    same = [];
  for (const [o, m] of pairs) {
    const a = there.get(o),
      b = byId.get(m);
    (a.text.trim() !== b.text.trim() || a.type !== b.type ? changed : same).push({ o: a, m: b });
  }
  const links = [],
    mineLinks = new Map(edges.map(e => [e.from + '>' + e.to, e])),
    seen = new Set();
  for (const e of other.edges) {
    const a = pairs.get(e.from),
      b = pairs.get(e.to);
    if (!a || !b) continue;
    const mine = mineLinks.get(a + '>' + b);
    seen.add(a + '>' + b);
    if (!mine) links.push({ kind: 'there', from: a, to: b, type: e.label || e.type });
    else if (mine.type !== e.type || (mine.label || '') !== (e.label || ''))
      links.push({ kind: 'changed', from: a, to: b, type: mine.label || mine.type, was: e.label || e.type, id: mine.id });
  }
  for (const e of edges)
    if (back.has(e.from) && back.has(e.to) && !seen.has(e.from + '>' + e.to))
      links.push({ kind: 'here', from: e.from, to: e.to, type: e.label || e.type, id: e.id });
  return {
    pairs,
    changed,
    same,
    here: nodes.filter(n => !back.has(n.id)),
    there: other.nodes.filter(n => !pairs.has(n.id)),
    links
  };
}
function placeGhosts(r) {
  const mid = a => (a.length ? [...a].sort((x, y) => x - y)[a.length >> 1] : 0),
    there = new Map(cmp.map.nodes.map(n => [n.id, n])),
    byId = new Map(nodes.map(n => [n.id, n])),
    deltas = [...r.pairs].map(([o, m]) => [byId.get(m).x - there.get(o).x, byId.get(m).y - there.get(o).y]);
  let dx = mid(deltas.map(d => d[0])),
    dy = mid(deltas.map(d => d[1]));
  if (!deltas.length && nodes.length && cmp.map.nodes.length) {
    const p = beside(),
      b = boundsOf(cmp.map.nodes.map(n => ({ x: n.x, y: n.y, w: 1, h: 1 })));
    dx = p.x - b.x;
    dy = p.y - b.y;
  }
  const taken = nodes.map(n => padRect(geom(n), 18));
  return r.there.map(n => {
    const g = geom({ ...n, id: 'ghost-' + n.id }),
      box = { id: n.id, n, x: Math.round(n.x + dx), y: Math.round(n.y + dy), w: g.w, h: g.h };
    for (let i = 0; i <= taken.length; i++) {
      const hit = taken.find(t => overlap(t, box));
      if (!hit) break;
      box.y = Math.round(hit.y + hit.h + 1);
    }
    taken.push(padRect(box, 18));
    return box;
  });
}
function paintCompare() {
  const r = cmp.result;
  if (!r) return;
  const here = new Set(r.here.map(n => n.id)),
    changed = new Set(r.changed.map(c => c.m.id));
  for (const n of nodes) {
    const el = $(n.id);
    if (!el) continue;
    el.classList.toggle('c-here', here.has(n.id));
    el.classList.toggle('c-changed', changed.has(n.id));
    el.querySelector('.kind').dataset.c = here.has(n.id) ? 'only here' : changed.has(n.id) ? 'changed' : '';
  }
}
function drawGhosts() {
  const layer = $('ghosts');
  layer.replaceChildren();
  if (!cmp?.result) return;
  const r = cmp.result,
    at = new Map(cmp.ghosts.map(g => [g.id, g])),
    svg = svgEl('svg', { class: 'ghostLines' }),
    geo = id => {
      if (at.has(id)) return at.get(id);
      const m = nodes.find(n => n.id === r.pairs.get(id));
      return m && !collapsedGroup(m.id) ? geom(m) : null;
    };
  for (const e of cmp.map.edges) {
    if (!at.has(e.from) && !at.has(e.to)) continue;
    const A = geo(e.from),
      B = geo(e.to);
    if (!A || !B) continue;
    svg.append(
      svgEl('path', {
        d: flowing({ ...e, start: null, end: null, bends: null, style: 'flow' }, A, B, [], null, 0).d,
        stroke: familyOf(e)[0],
        'stroke-width': 1.6,
        'stroke-dasharray': '3 5',
        fill: 'none',
        'marker-end': arrow(familyOf(e)[0])
      })
    );
  }
  layer.append(svg);
  for (const g of cmp.ghosts) {
    const el = uiText('div', '', 'note ghostNote');
    el.dataset.ghost = g.id;
    el.style.cssText = 'left:' + g.x + 'px;top:' + g.y + 'px;width:' + g.w + 'px;--accent:' + TYPES[g.n.type];
    const kind = uiText('div', '', 'kind');
    kind.append(typeIcon(g.n.type), g.n.type);
    kind.dataset.c = 'not here';
    el.append(kind, uiText('div', g.n.text || ASK[g.n.type] || 'Empty note', 'body'));
    paintNote(el, { ...g.n, quote: null, answer: null });
    el.onpointerdown = e => {
      if (e.button === 0 && !space) e.stopPropagation();
    };
    el.onclick = e => {
      e.stopPropagation();
      if (!locked()) showMenu(e.clientX, e.clientY, [['Add to my map', () => bringIn(g.id)]]);
    };
    layer.append(el);
  }
}
function bringIn(id) {
  const g = cmp.ghosts.find(g => g.id === id);
  if (!g) return;
  const r = cmp.result;
  commit();
  const made = { ...g.n, id: uid(), x: g.x, y: g.y };
  delete made.argument;
  delete made.locked;
  if (!reading || reading.text !== cmp.map.reading?.text) delete made.quote;
  const near = cmp.map.edges
    .filter(e => e.from === id || e.to === id)
    .map(e => nodes.find(n => n.id === r.pairs.get(e.from === id ? e.to : e.from)))
    .find(Boolean);
  if (near?.argument) made.argument = near.argument;
  nodes.push(made);
  cmp.forced.set(id, made.id);
  for (const e of cmp.map.edges) {
    const from = e.from === id ? made.id : r.pairs.get(e.from),
      to = e.to === id ? made.id : r.pairs.get(e.to);
    if ((e.from === id || e.to === id) && from && to) edges.push({ id: eid(), from, to, type: e.type, label: e.label || '' });
  }
  render();
  after();
  notifyChange('Added to your map');
}
function drawCompare() {
  cmp.result = compareMaps();
  cmp.ghosts = placeGhosts(cmp.result);
  drawGhosts();
  paintCompare();
  const r = cmp.result,
    box = $('review'),
    scroll = box.scrollTop,
    head = uiText('div', '', 'reviewHead'),
    close = uiAction('✕', endCompare);
  close.setAttribute('aria-label', 'Close comparison');
  head.append(uiText('strong', 'Compare'), close);
  const same = r.same.length,
    p = uiText('p', 'This map, compared with ');
  p.append(uiText('b', '“' + cmp.name + '”'));
  box.replaceChildren(head, p);
  const tally = uiText('div', '', 'tally');
  for (const [n, t, c] of [
    [same, 'the same', ''],
    [r.changed.length, 'changed', 'changed'],
    [r.here.length, 'only here', 'here'],
    [r.there.length, 'only there', 'there']
  ])
    if (n) tally.append(uiText('span', n + ' ' + t, c));
  box.append(tally);
  if (r.changed.some(c => c.o.text.trim() !== c.m.text.trim())) {
    const key = uiText('p', '');
    key.append(uiText('ins', 'Green'), ' words are from this map. ', uiText('del', 'Struck-out'), ' words are from the other.');
    box.append(key);
  }
  const name = id => {
      const t = nodes.find(n => n.id === id);
      return '“' + (t?.text || t?.type || '').slice(0, 42) + ((t?.text || '').length > 42 ? '…' : '') + '”';
    },
    section = (title, list, make) => {
      if (!list.length) return;
      box.append(uiText('h2', title));
      for (const x of list) {
        const a = document.createElement('article');
        make(a, x);
        box.append(a);
      }
    };
  const go = (label, id) => {
    const b = uiAction(label, () => focusNote(id));
    b.className = 'quote';
    b.title = 'Show on the map';
    return b;
  };
  if (!r.pairs.size)
    box.append(uiText('p', 'No matching ideas were found. Comparing works best when both maps started from the same file.'));
  else if (!r.changed.length && !r.here.length && !r.there.length && !r.links.length)
    box.append(uiText('p', 'The two maps say the same thing.'));
  section('Changed', r.changed, (a, { o, m }) => {
    a.style.setProperty('--tone', '#c98a1b');
    const b = go('', m.id);
    if (o.text.trim() === m.text.trim()) b.textContent = m.text || 'Empty note';
    else
      for (const [k, w] of wordDiff(o.text, m.text)) {
        const t = document.createElement(k === 'same' ? 'span' : k);
        t.textContent = w;
        b.append(t, ' ');
      }
    a.append(b);
    if (o.type !== m.type) a.append(uiText('small', o.type + ' → ' + m.type));
    const key = o.answer || m.answer;
    if (key) a.append(uiText('small', 'Suggested answer: ' + key));
  });
  section('Only in “' + cmp.name + '”', r.there, (a, n) => {
    a.style.setProperty('--tone', '#7a6fc4');
    const b = uiAction(n.type + ': ' + (n.text || 'empty note'), () => showGhost(n.id));
    b.className = 'quote';
    const row = uiText('div', '', 'reviewRow'),
      add = uiAction('Add to my map', () => bringIn(n.id));
    add.className = 'fix';
    row.append(add);
    a.append(b, row);
  });
  section('Only in this map', r.here, (a, n) => {
    a.style.setProperty('--tone', '#2c8463');
    a.append(go(n.type + ': ' + (n.text || 'empty note'), n.id));
  });
  section('Links', r.links, (a, l) => {
    a.style.setProperty('--tone', '#8b8d95');
    a.append(
      go(name(l.from) + ' → ' + name(l.to), l.from),
      uiText(
        'small',
        l.kind === 'changed'
          ? 'Here “' + l.type + '”, there “' + l.was + '”'
          : l.kind === 'here'
            ? 'Only in this map · ' + l.type
            : 'Only in the other map · ' + l.type
      )
    );
  });
  box.scrollTop = scroll;
}
function showGhost(id) {
  const g = cmp.ghosts.find(g => g.id === id);
  if (!g) return;
  stopZoom();
  select(null);
  view.z = Math.max(0.8, view.z);
  view.x = canvas.clientWidth / 2 - (g.x + g.w / 2) * view.z;
  view.y = canvas.clientHeight / 2 - (g.y + g.h / 2) * view.z;
  transform();
  const el = document.querySelector('[data-ghost="' + id + '"]');
  el?.classList.remove('flash');
  void el?.offsetWidth;
  el?.classList.add('flash');
}
function startCompare(map, name) {
  endWhatIf();
  toggleReading(false);
  setDepth(2, false);
  sideView = null;
  finishEdit();
  cmp = { map, name: (name || map.title).slice(0, 60), forced: new Map(), ghosts: [], result: null };
  $('review').hidden = false;
  $('review').setAttribute('aria-label', 'Compare maps');
  $('check').classList.remove('active');
  $('check').setAttribute('aria-pressed', 'false');
  document.body.classList.add('comparing');
  select(null);
  drawCompare();
  render();
  fit();
}
function endCompare() {
  if (!cmp) return;
  cmp = null;
  $('review').hidden = true;
  $('review').replaceChildren();
  $('review').setAttribute('aria-label', 'Check my argument');
  $('ghosts').replaceChildren();
  document.body.classList.remove('comparing');
  render();
  transform();
}
function pickCompare() {
  finishEdit();
  if (!nodes.length) {
    status('Add some notes first, then compare.');
    return;
  }
  $('compareInput').value = '';
  $('compareInput').click();
}
$('compareInput').onchange = async () => {
  const f = $('compareInput').files[0];
  if (!f) return;
  let d;
  try {
    d = parseMap(await f.text());
  } catch {
    await ask({
      title: 'This file could not be compared',
      message: 'Choose a map file or a shared page saved from this app.',
      ok: 'OK'
    });
    return;
  }
  startCompare(d, d.title === $('name').value ? f.name.replace(/\.(json|html)$/i, '') : d.title);
};
