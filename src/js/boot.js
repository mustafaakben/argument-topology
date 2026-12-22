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
// A link can carry a map as text: index.html#map=Conclusion%3A%20… The part after # is never sent to a server.
function mapFromLink() {
  if (!location.hash.startsWith('#map=')) return null;
  let d = null;
  try {
    d = valid(parseText(decodeURIComponent(location.hash.slice(5))));
  } catch {}
  history.replaceState(null, '', location.pathname + location.search);
  if (d?.nodes.length) return d;
  ask({
    title: 'This link has no map in it',
    message: 'It may have been cut short. Ask for the map as a text file instead.',
    ok: 'OK'
  });
  return null;
}
const linkMap = mapFromLink();
if (firstVisit && !linkMap) addStarter(true);
else render();
if (linkMap) offerMap(linkMap);
window.addEventListener('hashchange', () => {
  const d = mapFromLink();
  if (d) offerMap(d);
});
if (EMBED && !localStorageHas(MAP_KEY)) {
  document.title = $('name').value;
  prefs.guideDone = true;
  showGuide();
  fit();
  if (EMBED.mode === 'present') startPresent();
}
