function data() {
  return {
    format: 'argument-canvas-v2',
    title: $('name').value,
    nodes,
    edges,
    groups,
    connectorMode,
    ...(reading ? { reading } : {}),
    ...(puzzle ? { puzzle } : {})
  };
}
function openExchange(importing = false) {
  finishEdit();
  $('exchangeTitle').textContent = importing ? 'Paste an AI reply' : 'Send to an AI assistant';
  $('payload').value = importing
    ? ''
    : 'Interpret this argument topology. Preserve note IDs, distinguish my claims from your inferences, and propose additions or revisions. Return updated JSON in the same format so I can import it.\n\n' +
      JSON.stringify(data(), null, 2);
  $('copy').hidden = importing;
  $('appendArg').hidden = !importing;
  $('apply').hidden = !importing;
  $('exchangeMsg').textContent = importing
    ? 'Paste the full reply here. Add alongside keeps your current map. Replace swaps it, and your current map is saved as a version first.'
    : 'Copy this into ChatGPT, Claude or another assistant, then bring its reply back with File › AI assistant › Paste a reply.';
  $('exchange').showModal();
}
function valid(d) {
  if (!d || !Array.isArray(d.nodes) || !Array.isArray(d.edges)) throw Error('Expected nodes and edges arrays.');
  let ids = new Set(),
    ns = d.nodes.map((n, i) => {
      let id = String(n.id ?? 'n' + (i + 1));
      if (!/^[a-zA-Z][a-zA-Z0-9_-]{0,60}$/.test(id) || id.startsWith('proxy-') || ids.has(id))
        throw Error('Invalid or duplicate node ID.');
      ids.add(id);
      let type = Object.hasOwn(TYPES, n.type) ? n.type : 'Note';
      return {
        id,
        type,
        ...extraFields(n),
        ...(Number.isFinite(n.w) ? { w: Math.max(140, n.w) } : {}),
        ...(Number.isFinite(n.h) ? { h: Math.max(74, n.h) } : {}),
        text: String(n.text ?? [n.title, n.notes].filter(Boolean).join('\n') ?? ''),
        x: Number.isFinite(n.x) ? n.x : i * 252,
        y: Number.isFinite(n.y) ? n.y : 0,
        ...(typeof n.templateSlot === 'string' ? { templateSlot: n.templateSlot } : {}),
        ...(typeof n.template === 'string' ? { template: n.template } : {})
      };
    });
  let eids = new Set(),
    es = d.edges.map((e, i) => {
      if (!ids.has(e.from) || !ids.has(e.to) || e.from === e.to) throw Error('Invalid connection endpoint.');
      let id = String(e.id ?? 'e' + (i + 1));
      if (eids.has(id)) throw Error('Duplicate edge ID.');
      eids.add(id);
      return {
        id,
        ...edgeFields(e),
        from: e.from,
        to: e.to,
        type: REL.includes(e.type) ? e.type : 'Relates to',
        label: String(e.label ?? (REL.includes(e.type) ? '' : (e.type ?? '')))
      };
    });
  let used = new Set(),
    gids = new Set();
  let gs = (Array.isArray(d.groups) ? d.groups : [])
    .map((g, i) => {
      let id = String(g.id || 'g' + i);
      if (!/^[a-zA-Z][a-zA-Z0-9_-]{0,60}$/.test(id) || gids.has(id)) throw Error('Invalid group ID.');
      gids.add(id);
      return {
        id,
        title: String(g.title || 'Argument group').slice(0, 100),
        members: (Array.isArray(g.members) ? g.members : []).filter(id => ids.has(id) && !used.has(id) && (used.add(id), true)),
        collapsed: !!g.collapsed
      };
    })
    .filter(g => g.members.length);
  return {
    nodes: ns,
    edges: es,
    groups: gs,
    connectorMode: modeOf(d.connectorMode),
    reading: cleanReading(d.reading),
    puzzle: cleanPuzzle(d.puzzle, ids),
    title: String(d.title || d.project || 'Untitled argument'),
    seq: 1 + Math.max(0, ...ns.concat(es, gs).map(n => Number(n.id.match(/\d+$/)?.[0]) || 0))
  };
}
$('appendArg').onclick = () => {
  try {
    let v = $('payload').value;
    const d = valid(JSON.parse(v.slice(v.indexOf('{'), v.lastIndexOf('}') + 1)));
    appendArgument(d);
    $('exchange').close();
  } catch (e) {
    $('exchangeMsg').textContent = 'Could not add argument. ' + e.message;
  }
};
$('apply').onclick = () => {
  try {
    let val = $('payload').value.trim();
    let d = valid(JSON.parse(val.slice(val.indexOf('{'), val.lastIndexOf('}') + 1)));
    loadMap(d);
    $('exchange').close();
  } catch (e) {
    $('exchangeMsg').textContent = 'Import failed: ' + e.message;
  }
};
$('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText($('payload').value);
    $('exchangeMsg').textContent = 'Copied. Paste it into your AI assistant.';
  } catch {
    $('payload').select();
    $('exchangeMsg').textContent = 'Text selected. Press Ctrl+C or Command+C.';
  }
};

$('file').onclick = e => {
  const b = e.currentTarget.getBoundingClientRect(),
    x = b.left,
    y = b.bottom + 4,
    root = () =>
      showMenu(x, y, [
        ['Open file…', openFile, 'Ctrl+O'],
        ['Import text…', () => openText(), 'I'],
        ['Save file', saveFile, 'Ctrl+S'],
        null,
        ['Share as a web page…', openShare],
        [
          'Export ›',
          () =>
            showMenu(x, y, [
              ['‹ Back', root],
              null,
              ['Picture for slides (PNG)', () => exportImage('png')],
              ['Picture that stays sharp (SVG)', () => exportImage('svg')],
              ['Print or save as PDF…', printMap],
              ['Copy as text', copyOutline]
            ])
        ],
        null,
        ['Version history…', () => openHistory()],
        ...(EMBED ? [['Restore the shared original…', restoreShared]] : []),
        ['Clear canvas…', clearCanvas]
      ]);
  root();
};
$('more').onclick = e => {
  const b = e.currentTarget.getBoundingClientRect(),
    x = b.right - 245,
    y = b.bottom + 4,
    back = ['‹ Back', () => root()],
    root = () =>
      showMenu(x, y, [
        ['Connect notes', () => beginConnect(selected), 'C'],
        ['Tidy the map ›', openTidy],
        ['What if this is wrong?', () => startWhatIf(), 'X'],
        ['Turn into a puzzle…', () => askPuzzle()],
        ['Compare with another map…', pickCompare],
        ['Reading', () => toggleReading(), $('reading').hidden ? 'R' : '✓'],
        [
          'AI assistant ›',
          () =>
            showMenu(x, y, [back, null, ['Send this map…', () => openExchange()], ['Paste a reply…', () => openExchange(true)]])
        ],
        null,
        ['Find notes…', openFind, 'Ctrl+F'],
        ...(filterState.q || filterState.type ? [['Clear active filter', clearFilter]] : []),
        ['All commands…', palette, 'Ctrl+K'],
        ...(argumentNames().length ? [['Arguments on this canvas ›', () => argumentsMenu(x, y)]] : []),
        null,
        [
          'View ›',
          () =>
            showMenu(x, y, [
              back,
              null,
              ['Legend', toggleLegend, prefs.legend ? '✓' : ''],
              ['Minimap', toggleMinimap, miniVisible ? '✓' : 'M'],
              ['Display settings ›', () => optionsMenu(x, y)]
            ])
        ],
        ['Quick guide', () => showGuide(true)],
        ['Keyboard shortcuts', help, '?']
      ]);
  root();
};
$('present').onclick = () => startPresent();
$('add').onclick = e => {
  const b = $('add').getBoundingClientRect(),
    p = center();
  addPicker(b.left, b.bottom + 4, freePoint({ x: p.x - 94, y: p.y - 38 }, 188, 86));
};
$('connect').onclick = () => (connecting ? endConnect() : beginConnect(selected));
$('templates').onclick = () => openGallery();
$('undo').onclick = undoAction;
$('redo').onclick = redoAction;
$('plus').onclick = () => zoomCenter(1 + 0.05 * prefs.zoomSpeed);
$('minus').onclick = () => zoomCenter(1 / (1 + 0.05 * prefs.zoomSpeed));
$('zoom').onclick = () => {
  stopZoom();
  zoomCenter(1 / view.z);
};
$('fit').onclick = fit;
let titleBefore = null;
$('name').onfocus = () => (titleBefore = snapshot());
$('name').onchange = () => {
  if (titleBefore) {
    undo.push(titleBefore);
    redo = [];
    titleBefore = null;
  }
  after();
};
$('name').onkeydown = e => {
  if (e.key === 'Enter' || e.key === 'Escape') $('name').blur();
};
document.querySelectorAll('[data-close]').forEach(b => (b.onclick = () => $(b.dataset.close).close()));
window.addEventListener('keydown', e => {
  if (
    e.target.matches('input,textarea,select') ||
    document.querySelector('dialog[open]') ||
    (e.target.closest?.('#reading') && !e.ctrlKey && !e.metaKey && ['Enter', ' ', 'Tab', 'ArrowDown', 'ArrowUp'].includes(e.key))
  )
    return;
  let k = e.key.toLowerCase();
  if (whatIf) {
    if (k === 'escape') endWhatIf();
    else if (k === 'f' && !e.ctrlKey && !e.metaKey) fit();
    return;
  }
  if (pres) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (['arrowright', 'arrowdown', ' ', 'enter', 'pagedown'].includes(k)) {
      e.preventDefault();
      stepPresent(1);
    } else if (['arrowleft', 'arrowup', 'backspace', 'pageup'].includes(k)) {
      e.preventDefault();
      stepPresent(-1);
    } else if (k === 'home' || k === 'end') {
      e.preventDefault();
      stepPresent(k === 'home' ? -1e9 : 1e9);
    } else if (k === 'f') presentFull();
    else if (k === 'escape') endPresent();
    return;
  }
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && k === 's') {
    e.preventDefault();
    saveFile();
    return;
  }
  if ((e.ctrlKey || e.metaKey) && k === 'o') {
    e.preventDefault();
    openFile();
    return;
  }
  if (k.startsWith('arrow') && !e.ctrlKey && !e.metaKey && !e.altKey && nodes.length) {
    e.preventDefault();
    walkSelection(k.slice(5));
    return;
  }
  if (k === 'f2' && selected) {
    e.preventDefault();
    edit(selected);
    return;
  }
  if ((e.ctrlKey || e.metaKey) && k === 'k') {
    e.preventDefault();
    palette();
    return;
  }
  if (!e.ctrlKey && !e.metaKey && !e.altKey && (k === 'p' || k === 'w')) {
    e.preventDefault();
    startPresent();
    return;
  }
  if (k === 'escape' && cmp && menu.hidden && !selection.size && !picked) {
    endCompare();
    return;
  }
  if (k === 'escape') {
    hidePeek();
    dismissNotice();
    hideMenu();
  }
  if (k === 'h' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.repeat) {
    setHand(!handMode);
    return;
  }
  if (k === 'escape') setHand(false);
  if (k === '?') {
    e.preventDefault();
    help();
    return;
  }
  if (k === 'escape') {
    document.body.classList.remove('zen');
    focusOn(null, 'all');
  }
  if (
    ['tab', 'enter'].includes(k) &&
    !e.ctrlKey &&
    !e.metaKey &&
    !e.shiftKey &&
    !e.altKey &&
    menu.hidden &&
    selected &&
    !e.target.matches('button')
  ) {
    e.preventDefault();
    linked(selected, null, null, k === 'tab');
    return;
  }
  if (k === 'escape' && gesture) {
    gesture();
    return;
  }
  if (picked && (k === 'delete' || k === 'backspace')) {
    e.preventDefault();
    let line = edges.find(x => x.id === picked);
    if (line) deleteLine(line);
    return;
  }
  if ((e.ctrlKey || e.metaKey) && e.shiftKey && k === 's') {
    e.preventDefault();
    openHistory(true);
    return;
  }
  if ((e.ctrlKey || e.metaKey) && k === 'f') {
    e.preventDefault();
    openFind();
    return;
  }
  if ((e.ctrlKey || e.metaKey) && k === 'a') {
    e.preventDefault();
    setSelection(nodes.map(n => n.id));
    return;
  }
  if ((e.ctrlKey || e.metaKey) && k === 'c' && selected) {
    e.preventDefault();
    copySubgraph();
    return;
  }
  if ((e.ctrlKey || e.metaKey) && k === 'd' && selected) {
    e.preventDefault();
    duplicateSelection();
    return;
  }
  if ((e.ctrlKey || e.metaKey) && k === 'g' && selection.size > 1) {
    e.preventDefault();
    makeGroup();
    return;
  }
  if (k === 'escape') {
    hideMenu();
    endConnect();
    select(null);
  } else if ((e.ctrlKey || e.metaKey) && k === 'z') {
    e.preventDefault();
    e.shiftKey ? redoAction() : undoAction();
  } else if ((e.ctrlKey || e.metaKey) && k === 'y') {
    e.preventDefault();
    redoAction();
  } else if (!e.ctrlKey && !e.metaKey && !e.altKey) {
    if (k === 'n') $('add').click();
    if (k === 'c') $('connect').click();
    if (k === 'i') {
      e.preventDefault();
      openText();
    }
    if (k === 'k') $('check').click();
    if (k === 'x') startWhatIf();
    if (k === 'r') toggleReading();
    if (['1', '2', '3'].includes(k) && nodes.length >= DEPTH_FROM) setDepth(Number(k) - 1);
    if (k === 'f') fit();
    if (k === 'l') autoLayout('LR');
    if (k === 'm') toggleMinimap();
    if ((k === 'delete' || k === 'backspace') && selected) {
      e.preventDefault();
      removeSelected();
    }
    if (k === ' ') {
      e.preventDefault();
      space = true;
      canvas.classList.add('pan');
    }
  }
});
window.addEventListener('keyup', e => {
  if (e.key === ' ') {
    space = false;
    canvas.classList.remove('pan');
  }
});
window.addEventListener('blur', () => {
  space = false;
  canvas.classList.remove('pan');
});
// Paste on the canvas: copied notes, a whole map, or an argument written as text.
document.addEventListener('paste', e => {
  if (locked() || e.target.matches('input,textarea,select') || document.querySelector('dialog[open]')) return;
  const text = e.clipboardData.getData('text/plain');
  let d = null;
  try {
    d = valid(JSON.parse(text));
  } catch {}
  if (d) {
    e.preventDefault();
    JSON.parse(text).format === 'argument-canvas-subgraph-v1' ? pasteSubgraph(center(), d) : offerMap(d);
  } else if (isOutline(text)) {
    e.preventDefault();
    offerMap(valid(parseText(text)));
  } else if (clipboard) {
    e.preventDefault();
    pasteSubgraph();
  } else if (text.trim().includes('\n')) {
    // Ordinary writing: show how it would be read before anything changes.
    e.preventDefault();
    openText(text);
  }
});
function uiText(tag, text, cls) {
  const el = document.createElement(tag);
  el.textContent = text;
  if (cls) el.className = cls;
  return el;
}
function uiAction(label, fn) {
  const b = uiText('button', label);
  b.onclick = fn;
  return b;
}
function graphMini(rects, links, active = [], current = null, steps = null) {
  const b = boundsOf(rects, 26),
    svg = svgEl('svg', { viewBox: [b.x, b.y, b.w, b.h].join(' '), 'aria-hidden': true });
  const map = new Map(rects.map(r => [r.id, r]));
  for (const e of links) {
    let s = map.get(e.from),
      t = map.get(e.to);
    if (!s || !t) continue;
    let a = centerOf(s),
      z = centerOf(t);
    svg.append(
      svgEl('line', {
        x1: a.x,
        y1: a.y,
        x2: z.x,
        y2: z.y,
        stroke: e === current ? '#8263de' : '#9998',
        'stroke-width': e === current ? 13 : 5
      })
    );
  }
  for (const r of rects) {
    const lit = !active.length || active.includes(r.id),
      accent = TYPES[r.type] || '#8873db';
    const box = svgEl('rect', {
      x: r.x,
      y: r.y,
      width: r.w,
      height: r.h,
      rx: 14,
      fill: accent,
      opacity: lit ? 1 : 0.22,
      stroke: r.id === active[0] ? 'currentColor' : 'none',
      'stroke-width': 6
    });
    if (steps?.has(r.id)) {
      const index = steps.get(r.id);
      box.setAttribute('data-step', index);
      const title = svgEl('title', {});
      title.textContent = nodes.find(n => n.id === r.id).text;
      box.append(title);
      box.onclick = () => {
        tourIndex = index;
        showStep();
      };
    }
    svg.append(box);
  }
  return svg;
}
