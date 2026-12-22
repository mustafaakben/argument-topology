// ---- shared helpers -------------------------------------------------------
function showSaved(ok) {
  const s = $('saved');
  s.textContent = ok ? 'Saved' : 'Not saved';
  s.title = ok
    ? 'Saved in this browser. Use File › Save file to share it or keep a copy.'
    : 'This browser is blocking storage. Use File › Save file to keep your work.';
  s.classList.toggle('bad', !ok);
}
function ask({ title, message = '', value, ok = 'OK', alt = '' }) {
  return new Promise(done => {
    const d = $('askDialog'),
      input = $('askInput');
    $('askTitle').textContent = title;
    $('askText').textContent = message;
    $('askText').hidden = !message;
    input.hidden = value === undefined;
    input.value = value ?? '';
    $('askOk').textContent = ok;
    $('askAlt').textContent = alt;
    $('askAlt').hidden = !alt;
    d.returnValue = '';
    $('askCancel').onclick = () => d.close('');
    input.onkeydown = e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        d.close('ok');
      }
    };
    d.onclose = () => {
      const r = d.returnValue;
      done(r === 'alt' ? 'alt' : r !== 'ok' ? null : value === undefined ? 'ok' : input.value.trim() || null);
    };
    d.showModal();
    if (value !== undefined) {
      input.focus();
      input.select();
    } else $('askOk').focus();
  });
}
async function renameArgument(name) {
  const v = await ask({ title: 'Rename argument', value: name, ok: 'Rename' });
  if (v && v !== name)
    setArgument(
      membersOf(name).map(n => n.id),
      uniqueArgument(v)
    );
}
function parseMap(text) {
  // A page made with "Share as a web page" carries its map inside.
  const page = text.match(/<script id="embeddedMap" type="application\/json">([\s\S]*?)<\/script>/);
  if (page) return valid(JSON.parse(page[1]).map);
  return valid(JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)));
}
function loadMap(d) {
  if (cmp) endCompare();
  sideView = null;
  finishEdit();
  if (nodes.length) checkpoint('Before opening ' + d.title, 'automatic');
  commit();
  nodes = d.nodes;
  edges = d.edges;
  groups = d.groups || [];
  connectorMode = modeOf(d.connectorMode);
  reading = d.reading || null;
  puzzle = d.puzzle || null;
  seq = d.seq;
  selected = null;
  source = null;
  connecting = false;
  canvas.classList.remove('connect');
  $('name').value = d.title;
  render();
  fit();
  after();
}
function fileName(ext) {
  return (
    (($('name').value.trim() || 'argument')
      .replace(/[\\/:*?"<>|]+/g, '')
      .replace(/\s+/g, '-')
      .slice(0, 80) || 'argument') + ext
  );
}
function saveFile() {
  finishEdit();
  downloadObject(data(), fileName('.json'));
  status('File saved to your downloads.');
}
function openFile() {
  $('openInput').value = '';
  $('openInput').click();
}
async function takeFile(file) {
  if (!file) return;
  let d;
  try {
    const raw = await file.text();
    if (isExamples(raw)) {
      addExamples(raw);
      openGallery();
      return;
    }
    if (isTemplates(raw)) {
      addTemplates(JSON.parse(raw).templates);
      openGallery();
      return;
    }
    d = /\.(txt|md)$/i.test(file.name) ? parseText(raw) : parseMap(raw);
    if (!d.nodes.length) throw Error('No notes.');
    d = valid(d);
  } catch {
    await ask({
      title: 'This file could not be opened',
      message: 'Choose a map file, a shared page saved from this app, or a text file with one idea per line.',
      ok: 'OK'
    });
    return;
  }
  offerMap(d);
}
// Never replaces work without asking.
async function offerMap(d) {
  if (!nodes.length) {
    loadMap(d);
    return;
  }
  const r = await ask({
    title: 'Open “' + d.title + '”',
    message: 'Replace your current map, or add this one beside it? Your current map is saved as a version first.',
    ok: 'Replace',
    alt: 'Add beside'
  });
  if (r === 'ok') loadMap(d);
  else if (r === 'alt') appendArgument(d);
}
$('openInput').onchange = () => takeFile($('openInput').files[0]);
const hasFile = e => [...(e.dataTransfer?.types || [])].includes('Files');
window.addEventListener('dragover', e => {
  if (hasFile(e)) {
    e.preventDefault();
    $('dropHint').hidden = !!pres;
  }
});
window.addEventListener('dragleave', e => {
  if (!e.relatedTarget) $('dropHint').hidden = true;
});
window.addEventListener('drop', e => {
  if (!hasFile(e)) return;
  e.preventDefault();
  $('dropHint').hidden = true;
  if (!pres && !document.querySelector('dialog[open]')) takeFile(e.dataTransfer.files[0]);
});
// Arrow keys move to the nearest note in that direction.
function walkSelection(dir) {
  const from = nodes.find(n => n.id === selected);
  let next;
  if (!from) next = [...nodes].filter(n => !collapsedGroup(n.id) && !folded.has(n.id)).sort((a, b) => a.x - b.x || a.y - b.y)[0];
  else {
    const c = centerOf(geom(from)),
      [vx, vy] = vectors[{ up: 'top', down: 'bottom', left: 'left', right: 'right' }[dir]];
    let best = Infinity;
    for (const n of nodes) {
      if (n === from || collapsedGroup(n.id) || folded.has(n.id)) continue;
      const p = centerOf(geom(n)),
        main = (p.x - c.x) * vx + (p.y - c.y) * vy,
        side = Math.abs((p.x - c.x) * vy) + Math.abs((p.y - c.y) * vx);
      if (main > 4 && main + side * 2 < best) {
        best = main + side * 2;
        next = n;
      }
    }
  }
  if (!next) return;
  select(next.id);
  $('announce').textContent = next.type + ': ' + (next.text || 'empty note');
  const r = $(next.id)?.getBoundingClientRect(),
    b = canvas.getBoundingClientRect();
  if (r && (r.left < b.left || r.right > b.right || r.top < b.top || r.bottom > b.bottom)) focusNote(next.id);
}
menu.onkeydown = e => {
  if (e.key === 'Escape') {
    e.preventDefault();
    e.stopPropagation();
    hideMenu();
    return;
  }
  if (e.target.tagName === 'INPUT') return;
  const list = [...menu.querySelectorAll('button')],
    i = list.indexOf(document.activeElement);
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    list[(i + (e.key === 'ArrowDown' ? 1 : i < 0 ? 0 : -1) + list.length) % list.length]?.focus();
  } else if (/^[1-9]$/.test(e.key)) {
    e.preventDefault();
    list.find(b => b.querySelector('.muted')?.textContent === e.key)?.click();
  }
  if (!e.ctrlKey && !e.metaKey) e.stopPropagation();
};
// ---- legend and first-use guide -------------------------------------------
function drawLegend() {
  const box = $('legend');
  box.hidden = !prefs.legend;
  box.replaceChildren(uiText('strong', 'How ideas connect'));
  for (const [color, dash, name, desc] of Object.values(FAMILIES)) {
    const row = uiText('div', '', 'legendRow'),
      s = svgEl('svg', { viewBox: '0 0 44 10' });
    s.append(
      svgEl('path', {
        d: 'M1 5H38M34 1.500L38.500 5L34 8.500',
        stroke: color,
        'stroke-width': 2.2,
        fill: 'none',
        'stroke-dasharray': dash || 'none'
      })
    );
    const t = uiText('span', '');
    t.append(uiText('b', name), document.createTextNode(' ' + desc));
    row.append(s, t);
    box.append(row);
  }
}
function toggleLegend() {
  prefs.legend = !prefs.legend;
  savePrefs();
  drawLegend();
}
const GUIDE = [
  ['add', 'Click a note, then a + to add a reason or objection'],
  ['link', 'Click an arrow to say how ideas connect'],
  ['present', 'Press Present to walk through it']
];
let guideSeen = new Set();
function showGuide(reset = false) {
  if (reset) {
    guideSeen.clear();
    prefs.guideDone = false;
    savePrefs();
  }
  const box = $('guide');
  box.hidden = prefs.guideDone;
  if (prefs.guideDone) return;
  // One hint at a time, so it stays a single line and out of the way.
  const next = GUIDE.find(([k]) => !guideSeen.has(k));
  box.replaceChildren(
    uiText('strong', next ? 'Try it' : 'You are ready to go'),
    ...(next ? [uiText('div', next[1], 'guideStep'), uiText('small', guideSeen.size + 1 + ' of ' + GUIDE.length)] : [])
  );
  box.append(
    uiAction(guideSeen.size === GUIDE.length ? 'Close' : 'Skip', () => {
      prefs.guideDone = true;
      savePrefs();
      showGuide();
    })
  );
}
function tick(k) {
  if (prefs.guideDone || guideSeen.has(k)) return;
  guideSeen.add(k);
  showGuide();
}
drawLegend();
showGuide();
