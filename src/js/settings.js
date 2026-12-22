const defaultZoomSpeed = 2;
let prefs = {
    zoomSpeed: defaultZoomSpeed,
    grid: 20,
    snap: false,
    dark: false,
    semantic: true,
    motion: true,
    trace: true,
    background: 'dots',
    legend: false,
    guideDone: false
  },
  focusRoot = null,
  focusMode = 'all',
  hoverEdge = null,
  morph = null,
  pinch = null,
  wheelFrame = 0;
try {
  Object.assign(prefs, JSON.parse(stored('prefs') || '{}'));
} catch {}
if (!Number.isFinite(prefs.zoomSpeed) || prefs.zoomSpeed < 0.5 || prefs.zoomSpeed > 4) prefs.zoomSpeed = defaultZoomSpeed;
function speedSetting() {
  const box = document.createElement('div'),
    head = document.createElement('span'),
    readout = document.createElement('output'),
    slider = document.createElement('input'),
    ends = document.createElement('span');
  box.id = 'speedSetting';
  head.append(document.createTextNode('Zoom speed'), readout);
  Object.assign(slider, { type: 'range', min: '0.5', max: '4', step: '0.1', value: String(prefs.zoomSpeed) });
  slider.setAttribute('aria-label', 'Zoom speed');
  function reflect() {
    readout.textContent = prefs.zoomSpeed.toFixed(1) + '×';
    slider.setAttribute('aria-valuetext', readout.textContent);
  }
  slider.oninput = () => {
    prefs.zoomSpeed = Number(slider.value);
    reflect();
    savePrefs();
  };
  slider.onkeydown = e => {
    if (e.key === 'Escape') {
      hideMenu();
      $('more').focus();
    }
  };
  ends.className = 'muted';
  for (const label of ['Slow', 'Fast']) {
    const t = document.createElement('small');
    t.textContent = label;
    ends.append(t);
  }
  box.append(head, slider, ends);
  reflect();
  return box;
}
function savePrefs() {
  try {
    localStorage.setItem(STORE.prefs, JSON.stringify(prefs));
  } catch {}
  display();
  transform();
}
function display() {
  document.body.classList.toggle('dark', prefs.dark);
  const z = prefs.semantic ? view.z : 1;
  canvas.classList.toggle('overview', z < 0.25);
  canvas.classList.toggle('compact', z < 0.5);
  let unit = prefs.grid * view.z,
    c = prefs.dark ? '#484853' : '#d6d6d1';
  canvas.style.backgroundImage =
    prefs.background === 'plain'
      ? 'none'
      : prefs.background === 'lines'
        ? 'linear-gradient(' + c + '66 1px,transparent 1px),linear-gradient(90deg,' + c + '66 1px,transparent 1px)'
        : 'radial-gradient(' + c + ' .85px, transparent .95px)';
  canvas.style.backgroundSize = unit + 'px ' + unit + 'px';
  canvas.style.backgroundPosition =
    view.x - (unit / 2) * (prefs.background === 'dots') + 'px ' + (view.y - (unit / 2) * (prefs.background === 'dots')) + 'px';
}
function optionsMenu(x, y) {
  let toggle = (k, t) => [
    t,
    () => {
      prefs[k] = !prefs[k];
      savePrefs();
      if (!prefs.trace) {
        hoverEdge = null;
        highlight();
      }
      optionsMenu(x, y);
    },
    prefs[k] ? '✓' : ''
  ];
  showMenu(x, y, [
    toggle('dark', 'Dark mode'),
    toggle('motion', 'Animate layouts'),
    toggle('semantic', 'Semantic zoom'),
    toggle('trace', 'Trace arrows on hover'),
    null,
    toggle('snap', 'Snap to grid'),
    [
      'Background ›',
      () =>
        showMenu(
          x,
          y,
          ['dots', 'lines', 'plain'].map(k => [
            k[0].toUpperCase() + k.slice(1),
            () => {
              prefs.background = k;
              savePrefs();
            },
            prefs.background === k ? '✓' : ''
          ])
        )
    ],
    [
      'Grid spacing ›',
      () =>
        showMenu(
          x,
          y,
          [12, 20, 32, 48].map(k => [
            k + ' px',
            () => {
              prefs.grid = k;
              savePrefs();
            },
            prefs.grid === k ? '✓' : ''
          ])
        )
    ],
    null,
    ['Full screen', fullScreen],
    ['Keyboard shortcuts', help, '?'],
    null,
    speedSetting
  ]);
}
function fullScreen() {
  const exit = document.fullscreenElement || document.body.classList.contains('zen');
  document.body.classList.toggle('zen', !exit);
  if (document.fullscreenElement) document.exitFullscreen();
  else if (!exit && document.documentElement?.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {});
  transform();
}
$('exitZen').onclick = fullScreen;
document.addEventListener('fullscreenchange', () => {
  if (pres) {
    showPresent();
    return;
  }
  document.body.classList.toggle('zen', !!document.fullscreenElement);
  transform();
});
function help() {
  $('help').showModal();
}
