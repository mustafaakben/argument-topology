const VERSION_KEY = EMBED ? MAP_KEY + '-versions' : STORE.versions;
let versions = [];
function loadVersions() {
  try {
    const saved = JSON.parse((EMBED ? localStorage.getItem(VERSION_KEY) : stored('versions')) || '[]');
    if (Array.isArray(saved))
      versions = saved
        .filter(
          v =>
            v &&
            typeof v.name === 'string' &&
            typeof v.at === 'string' &&
            v.state &&
            Array.isArray(v.state.nodes) &&
            Array.isArray(v.state.edges)
        )
        .slice(0, 25);
  } catch {}
}
function storeVersions() {
  try {
    localStorage.setItem(VERSION_KEY, JSON.stringify(versions));
    return true;
  } catch {
    return false;
  }
}
function captureVersion() {
  return { ...JSON.parse(snapshot()), view: { ...view }, labelMode, connectorMode };
}
function checkpoint(name, kind = 'manual') {
  finishEdit();
  const at = new Date().toISOString(),
    v = {
      id: Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 9),
      name: String(name || 'Version ' + new Date().toLocaleString()).slice(0, 100),
      at,
      kind,
      state: captureVersion()
    };
  versions.unshift(v);
  if (versions.length > 25) versions.length = 25;
  return { version: v, saved: storeVersions() };
}
function downloadObject(obj, filename) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function currentMatches(v) {
  return (
    snapshot() ===
    JSON.stringify({
      title: v.state.title,
      nodes: v.state.nodes,
      edges: v.state.edges,
      groups: v.state.groups || [],
      seq: v.state.seq,
      connectorMode: modeOf(v.state.connectorMode),
      reading: v.state.reading || null,
      puzzle: v.state.puzzle || null
    })
  );
}
function renderHistory() {
  const list = $('versionList');
  list.replaceChildren();
  if (!versions.length) {
    const empty = document.createElement('p');
    empty.className = 'label';
    empty.textContent = 'No saved versions yet.';
    list.append(empty);
    return;
  }
  for (const v of versions) {
    const row = document.createElement('div');
    row.className = 'version-row';
    const info = document.createElement('div');
    info.className = 'version-info';
    const name = document.createElement('strong');
    name.textContent = v.name;
    const meta = document.createElement('small');
    let when = new Date(v.at);
    meta.textContent =
      (Number.isNaN(+when) ? v.at : when.toLocaleString()) +
      ' · ' +
      v.state.nodes.length +
      ' notes · ' +
      v.state.edges.length +
      ' links' +
      (v.kind === 'automatic' ? ' · automatic' : '') +
      (currentMatches(v) ? ' · current' : '');
    info.append(name, meta);
    row.append(info);
    const restoreBtn = document.createElement('button');
    restoreBtn.className = 'restore';
    restoreBtn.textContent = 'Restore';
    restoreBtn.disabled = currentMatches(v);
    restoreBtn.onclick = () => restoreVersion(v);
    const down = document.createElement('button');
    down.textContent = 'JSON';
    down.title = 'Download this version';
    down.onclick = () =>
      downloadObject(
        {
          format: 'argument-canvas-v2',
          title: v.state.title,
          nodes: v.state.nodes,
          edges: v.state.edges,
          groups: v.state.groups || [],
          connectorMode: modeOf(v.state.connectorMode),
          ...(v.state.reading ? { reading: v.state.reading } : {}),
          ...(v.state.puzzle ? { puzzle: v.state.puzzle } : {})
        },
        'argument-version-' + v.id + '.json'
      );
    const comp = document.createElement('button');
    comp.textContent = 'Compare';
    comp.title = 'See what changed since this version';
    comp.disabled = currentMatches(v);
    comp.onclick = () => {
      $('versionDialog').close();
      startCompare(valid(v.state), v.name);
    };
    row.append(restoreBtn, comp, down);
    list.append(row);
  }
}
function openHistory(focusName = false) {
  finishEdit();
  $('versionMsg').textContent = 'Versions stay in this browser. Download a backup to keep them elsewhere.';
  $('versionName').value = '';
  renderHistory();
  $('versionDialog').showModal();
  if (focusName) $('versionName').focus();
}
async function restoreVersion(v) {
  finishEdit();
  if (currentMatches(v)) {
    status('This version is already current.');
    return;
  }
  if (
    !(await ask({ title: 'Restore “' + v.name + '”?', message: 'Your current map is saved as a version first.', ok: 'Restore' }))
  )
    return;
  try {
    const d = valid(v.state);
    let backup = checkpoint('Before restoring ' + v.name, 'automatic');
    commit();
    nodes = d.nodes;
    edges = d.edges;
    groups = d.groups || [];
    connectorMode = modeOf(d.connectorMode);
    reading = d.reading || null;
    puzzle = d.puzzle || null;
    seq = d.seq;
    $('name').value = d.title;
    selected = null;
    source = null;
    connecting = false;
    canvas.classList.remove('connect');
    if (['smart', 'all', 'none'].includes(v.state.labelMode)) labelMode = v.state.labelMode;

    render();
    fit();
    after();
    if ($('versionDialog').open) $('versionDialog').close();
    status(
      'Version restored. ' +
        (backup.saved
          ? 'Previous canvas saved in history.'
          : 'Previous canvas retained in this session; browser storage unavailable.')
    );
  } catch (e) {
    status('Version could not be restored. ' + e.message);
  }
}
async function clearCanvas() {
  finishEdit();
  if (!nodes.length && !edges.length) {
    status('Canvas is already empty.');
    return;
  }
  if (!(await ask({ title: 'Clear the canvas?', message: 'A version is saved first, and you can undo.', ok: 'Clear' }))) return;
  const backup = checkpoint('Before clearing canvas', 'automatic');
  commit();
  nodes = [];
  edges = [];
  groups = [];
  reading = null;
  puzzle = null;
  selected = null;
  endConnect();
  fit();
  after();
  status(
    backup.saved
      ? 'Canvas cleared. Previous version saved.'
      : 'Canvas cleared. Previous version retained in this session; browser storage unavailable.'
  );
}
$('saveVersion').onclick = () => {
  const name = $('versionName').value.trim();
  const saved = checkpoint(name);
  $('versionName').value = '';
  renderHistory();
  $('versionMsg').textContent = saved.saved
    ? 'Version saved.'
    : 'Version retained for this session only; browser storage unavailable.';
};
$('versionName').onkeydown = e => {
  if (e.key === 'Enter') {
    e.preventDefault();
    $('saveVersion').click();
  }
};
$('backupHistory').onclick = () =>
  downloadObject(
    { format: 'argument-canvas-history-v1', savedAt: new Date().toISOString(), current: data(), versions },
    'argument-canvas-history.json'
  );
$('importHistory').onclick = () => {
  $('historyFile').value = '';
  $('historyFile').click();
};
$('historyFile').onchange = async () => {
  const file = $('historyFile').files[0];
  if (!file) return;
  try {
    const d = JSON.parse(await file.text());
    if (d.format !== 'argument-canvas-history-v1' || !Array.isArray(d.versions))
      throw Error('Choose a downloaded history JSON file.');
    const known = new Set(versions.map(v => v.id)),
      incoming = [];
    const entries = [...d.versions.slice(0, 25)];
    if (d.current)
      entries.unshift({
        id: 'backup-' + String(d.savedAt || file.lastModified),
        name: 'Canvas at backup',
        at: d.savedAt,
        kind: 'manual',
        state: d.current
      });
    for (const v of entries) {
      if (!v || !v.state) continue;
      const state = valid(v.state),
        id = String(v.id || 'import-' + Math.random().toString(36).slice(2));
      if (known.has(id)) continue;
      known.add(id);
      incoming.push({
        id,
        name: String(v.name || 'Imported version').slice(0, 100),
        at: typeof v.at === 'string' && Number.isFinite(Date.parse(v.at)) ? v.at : new Date().toISOString(),
        kind: v.kind === 'automatic' ? 'automatic' : 'manual',
        state: { ...state, labelMode: v.state.labelMode, connectorMode: v.state.connectorMode }
      });
    }
    versions = [...versions, ...incoming].sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, 25);
    const saved = storeVersions();
    renderHistory();
    $('versionMsg').textContent =
      incoming.length +
      ' versions imported. Current canvas unchanged.' +
      (saved ? '' : ' Browser storage unavailable; changes kept for this session only.');
  } catch (err) {
    $('versionMsg').textContent = 'History import failed: ' + err.message;
  }
};

loadVersions();

function undoAction() {
  dismissNotice();
  finishEdit();
  if (undo.length) {
    redo.push(snapshot());
    restore(undo.pop());
  }
}
function redoAction() {
  dismissNotice();
  finishEdit();
  if (redo.length) {
    undo.push(snapshot());
    restore(redo.pop());
  }
}
