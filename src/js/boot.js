let firstVisit = false;
let raw = null;
try {
  raw = EMBED ? (localStorage.getItem(MAP_KEY) ?? JSON.stringify(EMBED.map)) : stored('map');
  firstVisit = raw === null;
  let saved = JSON.parse(raw);
  if (saved) {
    let d = valid(saved);
    nodes = d.nodes;
    edges = d.edges;
    groups = d.groups || [];
    connectorMode = modeOf(d.connectorMode);
    reading = d.reading || null;
    puzzle = d.puzzle || null;
    seq = Math.max(d.seq, saved.seq || 1);
    $('name').value = d.title;
    if (['smart', 'all', 'none'].includes(saved.labelMode)) labelMode = saved.labelMode;
    if (saved.view && ['x', 'y', 'z'].every(k => Number.isFinite(saved.view[k])))
      view = { ...saved.view, z: Math.max(0.1, Math.min(2.5, saved.view.z)) };
  }
} catch {
  firstVisit = raw === null;
}
if (firstVisit) addStarter(true);
else render();
if (EMBED && !localStorageHas(MAP_KEY)) {
  document.title = $('name').value;
  prefs.guideDone = true;
  showGuide();
  fit();
  if (EMBED.mode === 'present') startPresent();
}
