// ---- text to map, and map to text ----
const SAMPLE =
  'Conclusion: Allow AI feedback on first drafts\n  because: It is available while students are still writing\n    evidence: Add a source or an example here\n  but: Students may accept changes they do not understand\n    reply: Ask them to explain one change they kept';
function parseText(text) {
  const map = readText(text),
    items = map.nodes.map(n => ({ id: n.id, ...geom({ ...n, w: 232, x: 0, y: 0 }) })),
    spots = new Map(fallbackPositions(items, map.edges, 'LR').map(p => [p.id, p])),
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
  $('textMsg').textContent = ok ? d.nodes.length + (d.nodes.length === 1 ? ' note' : ' notes') : 'Start with your conclusion.';
  $('textMake').disabled = $('textBeside').disabled = !ok;
}
function openText(text) {
  finishEdit();
  if ($('gallery').open) $('gallery').close();
  $('textInput').value = typeof text === 'string' ? text : SAMPLE;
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
$('startText').onclick = () => openText();
$('startStructure').onclick = () => openGallery();
$('startClaim').onclick = () => {
  const p = center();
  add({ x: p.x - 94, y: p.y - 38 }, 'Claim');
};
for (const type of ['pointerdown', 'dblclick']) $('empty').addEventListener(type, e => e.stopPropagation());
