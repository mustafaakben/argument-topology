// ---- text to map, and map to text ----
const SAMPLE =
  'Conclusion: Allow AI feedback on first drafts\n  because: It is available while students are still writing\n    evidence: Add a source or an example here\n  but: Students may accept changes they do not understand\n    reply: Ask them to explain one change they kept';
// An outline is a tree, so draw it as one: the conclusion on the right, every idea beside what it belongs to.
// Each branch keeps a band of its own from top to bottom, so notes can never overlap.
function treePositions(items, links) {
  const size = new Map(items.map(i => [i.id, i])),
    above = new Map(items.map(i => [i.id, links.filter(l => l.from === i.id).map(l => l.to)])),
    below = new Map(items.map(i => [i.id, []])),
    deep = new Map(),
    top = new Map();
  for (const [id, to] of above) if (to.length) below.get(to[0]).push(id);
  // An idea used twice sits left of everything it supports.
  const depthOf = (id, path = new Set()) => {
    if (deep.has(id)) return deep.get(id);
    if (path.has(id)) return 0;
    path.add(id);
    const d = Math.max(-1, ...above.get(id).map(up => depthOf(up, path))) + 1;
    path.delete(id);
    if (!path.size) deep.set(id, d);
    return d;
  };
  let y = 0;
  const place = id => {
    const start = y,
      h = size.get(id).h;
    top.set(id, start);
    const kids = below.get(id).filter(k => !top.has(k)),
      branch = kids.flatMap(place);
    if (kids.length) {
      const middle = k => top.get(k) + size.get(k).h / 2,
        at = (middle(kids[0]) + middle(kids.at(-1)) - h) / 2;
      if (at < start) for (const k of branch) top.set(k, top.get(k) + start - at);
      if (at < start) y += start - at;
      top.set(id, Math.max(start, at));
    }
    y = Math.max(y, top.get(id) + h + 36);
    return [id, ...branch];
  };
  for (const { id } of items)
    if (!above.get(id).length) {
      place(id);
      y += 60;
    }
  for (const { id } of items) if (!top.has(id)) place(id);
  const far = Math.max(0, ...items.map(i => depthOf(i.id)));
  return items.map(i => ({ id: i.id, x: (far - depthOf(i.id)) * 332, y: Math.round(top.get(i.id)) }));
}
function parseText(text) {
  const map = readText(text),
    items = map.nodes.map(n => ({ id: n.id, ...geom({ ...n, w: 232, x: 0, y: 0 }) })),
    spots = new Map(treePositions(items, map.edges).map(p => [p.id, p])),
    at = id => ({ x: spots.get(id).x, y: spots.get(id).y });
  for (const n of map.nodes) noteHeights.delete(n.id);
  return {
    ...map,
    nodes: map.nodes.map(n => ({ ...n, w: 232, ...at(n.id) })),
    groups: [],
    items: items.map((r, i) => ({ ...r, ...at(r.id), type: map.nodes[i].type }))
  };
}
const outlineLines = () => textLines(nodes, edges);
const outlineText = () => writeText({ title: $('name').value.trim(), nodes, edges });
function outlineSheet() {
  const box = uiText('section', '');
  box.append(uiText('h2', 'In words'));
  for (const l of outlineLines()) {
    const p = uiText('p', '');
    p.style.marginLeft = l.depth * 7 + 'mm';
    p.append(uiText('b', l.word + ': '), l.text);
    box.append(p);
  }
  return box;
}
async function copyOutline() {
  finishEdit();
  if (!nodes.length) {
    status('Add a note first.');
    return;
  }
  const text = outlineText();
  try {
    await navigator.clipboard.writeText(text);
    notifyChange('Copied as text · paste it into Word or an email', []);
  } catch {
    openText(text);
    $('textInput').select();
    $('textMsg').textContent = 'Press Ctrl+C to copy this text.';
  }
}
let textTimer = 0;
function previewText() {
  const d = parseText($('textInput').value),
    ok = d.nodes.length > 0;
  $('textPreview').replaceChildren(...(ok ? [graphMini(d.items, d.edges)] : []));
  $('textMsg').textContent = ok
    ? d.nodes.length + (d.nodes.length === 1 ? ' note' : ' notes')
    : 'Paste or type your argument. The gray lines show an example.';
  $('textMake').disabled = $('textBeside').disabled = !ok;
}
function openText(text) {
  finishEdit();
  if ($('gallery').open) $('gallery').close();
  $('textInput').value = typeof text === 'string' ? text : '';
  $('textInput').placeholder = SAMPLE;
  $('textBeside').hidden = !nodes.length;
  $('textMake').textContent = nodes.length ? 'Replace my map' : 'Make the map';
  previewText();
  $('textDialog').showModal();
  $('textInput').focus();
  $('textInput').select();
}
$('textInput').oninput = () => {
  clearTimeout(textTimer);
  textTimer = setTimeout(previewText, 120);
};
$('textInput').onkeydown = e => {
  const t = e.target,
    at = t.selectionStart,
    start = t.value.lastIndexOf('\n', at - 1) + 1;
  if (e.key === 'Tab') {
    e.preventDefault();
    if (e.shiftKey) {
      const n = Math.min(2, t.value.slice(start).match(/^ */)[0].length);
      if (n) t.setRangeText('', start, start + n, 'preserve');
    } else t.setRangeText('  ', start, start, 'preserve');
    t.oninput();
  } else if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey) {
    e.preventDefault();
    t.setRangeText('\n' + t.value.slice(start, at).match(/^ */)[0], at, t.selectionEnd, 'end');
    t.oninput();
  }
};
$('textMake').onclick = () => {
  const d = valid(parseText($('textInput').value));
  $('textDialog').close();
  loadMap(d);
};
$('textBeside').onclick = () => {
  const d = valid(parseText($('textInput').value));
  $('textDialog').close();
  appendArgument(d);
};
$('galleryText').onclick = () => openText();
$('gallerySave').onclick = () => {
  $('gallery').close();
  openMine();
};
$('startText').onclick = () => openText();
$('startStructure').onclick = () => openGallery();
$('startClaim').onclick = () => {
  const p = center();
  add({ x: p.x - 94, y: p.y - 38 }, 'Claim');
};
for (const type of ['pointerdown', 'dblclick']) $('empty').addEventListener(type, e => e.stopPropagation());
