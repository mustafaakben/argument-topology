'use strict';
// Taken before anything changes, so "Share as a web page" can write a clean copy of this same file.
const SOURCE = document.documentElement.outerHTML;
const EMBED = (() => {
  try {
    return JSON.parse(document.getElementById('embeddedMap').textContent);
  } catch {
    return null;
  }
})();
// Work is kept in this browser under names that never change, so updating the app keeps every map.
// The early files v000 to v020 each had their own names; the first visit copies from the newest of those.
const STORE = { map: 'argument-topology-map', prefs: 'argument-topology-prefs', versions: 'argument-topology-versions' };
const MAP_KEY = EMBED ? 'argument-topology-shared-' + EMBED.id : STORE.map;
function stored(kind) {
  const now = localStorage.getItem(STORE[kind]);
  if (now !== null) return now;
  for (let i = 20; i >= 0; i--) {
    const v = localStorage.getItem('argument-topology-' + (kind === 'map' ? '' : kind + '-') + 'v' + String(i).padStart(3, '0'));
    if (v !== null) return v;
  }
  return null;
}
const $ = id => document.getElementById(id),
  canvas = $('canvas'),
  world = $('world'),
  menu = $('menu');
const TYPES = {
  Note: '#777872',
  Premise: '#407ea8',
  Claim: '#6254b9',
  Evidence: '#32886b',
  Mechanism: '#8470b9',
  Hypothesis: '#9a7637',
  Question: '#ad8531',
  Gap: '#b46a40',
  Counterargument: '#ba5858',
  Resolution: '#388c78',
  Conclusion: '#6952b2',
  Condition: '#7f7b89',
  Junction: '#777872'
};
const ABOUT = {
  Claim: 'What you want people to accept',
  Premise: 'A reason the claim rests on',
  Evidence: 'Data, source or example',
  Counterargument: 'An objection or challenge',
  Conclusion: 'Where the argument ends up',
  Question: 'Something still open',
  Note: 'A plain note',
  Mechanism: 'How or why it happens',
  Hypothesis: 'A testable prediction',
  Gap: 'What is missing or unknown',
  Resolution: 'An answer to an objection',
  Condition: 'Holds only if this is true',
  Junction: 'Joins several notes (AND / OR)'
};
const GLYPH = {
  Claim: 'M5 5a5 5 0 0 1 7 0a5 5 0 0 0 7 0v9a5 5 0 0 1 -7 0a5 5 0 0 0 -7 0v-9M5 21v-7',
  Premise: 'M12 4l-8 4l8 4l8 -4l-8 -4M4 12l8 4l8 -4M4 16l8 4l8 -4',
  Evidence:
    'M14 3v4a1 1 0 0 0 1 1h4M12 21h-5a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2h7l5 5v4.5M14 17.5a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0M18.5 19.5l2.5 2.5',
  Counterargument: 'M8 9h8M8 13h6M13 18l-5 3v-3h-2a3 3 0 0 1 -3 -3v-8a3 3 0 0 1 3 -3h12a3 3 0 0 1 3 3v6M22 22l-5 -5M17 22l5 -5',
  Conclusion:
    'M11 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0M12 7a5 5 0 1 0 5 5M13 3.055a9 9 0 1 0 7.941 7.945M15 6v3h3l3 -3h-3v-3l-3 3M15 9l-3 3',
  Question: 'M3 12a9 9 0 1 0 18 0a9 9 0 0 0 -18 0M12 16v.01M12 13a2 2 0 0 0 .914 -3.782a1.98 1.98 0 0 0 -2.414 .483',
  Note: 'M13 20l7 -7M13 20v-6a1 1 0 0 1 1 -1h6v-7a2 2 0 0 0 -2 -2h-12a2 2 0 0 0 -2 2v12a2 2 0 0 0 2 2h7',
  Mechanism:
    'M10.325 4.317c.426 -1.756 2.924 -1.756 3.35 0a1.724 1.724 0 0 0 2.573 1.066c1.543 -.94 3.31 .826 2.37 2.37a1.724 1.724 0 0 0 1.065 2.572c1.756 .426 1.756 2.924 0 3.35a1.724 1.724 0 0 0 -1.066 2.573c.94 1.543 -.826 3.31 -2.37 2.37a1.724 1.724 0 0 0 -2.572 1.065c-.426 1.756 -2.924 1.756 -3.35 0a1.724 1.724 0 0 0 -2.573 -1.066c-1.543 .94 -3.31 -.826 -2.37 -2.37a1.724 1.724 0 0 0 -1.065 -2.572c-1.756 -.426 -1.756 -2.924 0 -3.35a1.724 1.724 0 0 0 1.066 -2.573c-.94 -1.543 .826 -3.31 2.37 -2.37c1 .608 2.296 .07 2.572 -1.065M9 12a3 3 0 1 0 6 0a3 3 0 0 0 -6 0',
  Hypothesis: 'M9 3l6 0M10 9l4 0M10 3v6l-4 11a.7 .7 0 0 0 .5 1h11a.7 .7 0 0 0 .5 -1l-4 -11v-6',
  Gap: 'M4 7h3a1 1 0 0 0 1 -1v-1a2 2 0 0 1 4 0v1a1 1 0 0 0 1 1h3a1 1 0 0 1 1 1v3a1 1 0 0 0 1 1h1a2 2 0 0 1 0 4h-1a1 1 0 0 0 -1 1v3a1 1 0 0 1 -1 1h-3a1 1 0 0 1 -1 -1v-1a2 2 0 0 0 -4 0v1a1 1 0 0 1 -1 1h-3a1 1 0 0 1 -1 -1v-3a1 1 0 0 1 1 -1h1a2 2 0 0 0 0 -4h-1a1 1 0 0 1 -1 -1v-3a1 1 0 0 1 1 -1',
  Resolution: 'M8 9h8M8 13h6M10.99 19.206l-2.99 1.794v-3h-2a3 3 0 0 1 -3 -3v-8a3 3 0 0 1 3 -3h12a3 3 0 0 1 3 3v6M15 19l2 2l4 -4',
  Condition: 'M21 17h-8l-3.5 -5h-6.5M21 7h-8l-3.495 5M18 10l3 -3l-3 -3M18 20l3 -3l-3 -3',
  Junction: 'M3 7h5l3.5 5h9.5M3 17h5l3.495 -5M18 15l3 -3l-3 -3'
};
function typeIcon(type, color) {
  const s = svgEl('svg', { viewBox: '0 0 24 24', 'aria-hidden': true, class: 'typeIcon' });
  s.append(
    svgEl('path', {
      d: GLYPH[type] || GLYPH.Note,
      fill: 'none',
      stroke: color || 'currentColor',
      'stroke-width': 2,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round'
    })
  );
  return s;
}
const ASK = {
  Claim: 'What do you want people to accept?',
  Premise: 'Because…',
  Evidence: 'What shows this? Add a source or example.',
  Counterargument: 'What would a critic say?',
  Conclusion: 'So, overall…',
  Question: 'What is still unclear?',
  Resolution: 'How would you answer that?',
  Mechanism: 'How does this work?',
  Hypothesis: 'If… then…',
  Gap: 'What is missing?',
  Condition: 'Only if…'
};
// Each side of a note adds a different kind of idea. [new note type, link type, points into this note?, tooltip]
const SIDE_ROLE = {
  left: ['Premise', 'Supports', true, 'Add a reason'],
  top: ['Evidence', 'Supports', true, 'Add evidence'],
  bottom: ['Counterargument', 'Contradicts', true, 'Add an objection'],
  right: ['Claim', 'Leads to', false, 'Add what follows']
};
const COMMON = ['Claim', 'Premise', 'Evidence', 'Counterargument', 'Conclusion', 'Question'];
const REL = [
  'Supports',
  'Leads to',
  'Causes',
  'Requires',
  'Contradicts',
  'Qualifies',
  'Explains',
  'Resolves',
  'Expands',
  'Relates to',
  'Joint support',
  'Sufficient pathway',
  'Subordinate support'
];
// Four link families. Colour, dash pattern and label all carry the meaning, never colour alone.
const FAMILIES = {
  support: ['#2c8463', '', 'Supports', 'gives a reason to accept'],
  oppose: ['#c04f4f', '7 5', 'Contradicts', 'argues against'],
  limit: ['#94650f', '2 5', 'Qualifies', 'limits or adds a condition'],
  flow: ['#6358b8', '', 'Leads to', 'explains, causes or follows']
};
const REL_INFO = {
  Supports: ['support', 'Gives a reason to accept'],
  Contradicts: ['oppose', 'Argues against'],
  Qualifies: ['limit', 'Limits, or holds only sometimes'],
  'Leads to': ['flow', 'One idea follows from another'],
  Explains: ['flow', 'Shows how or why'],
  Causes: ['flow', 'Brings it about'],
  Requires: ['limit', 'Cannot hold without it'],
  Resolves: ['support', 'Answers an objection or gap'],
  Expands: ['flow', 'Adds detail'],
  'Relates to': ['flow', 'A loose connection'],
  'Joint support': ['support', 'Works only together with others'],
  'Sufficient pathway': ['support', 'Enough on its own'],
  'Subordinate support': ['support', 'Backs up a supporting point']
};
const REL_COMMON = ['Supports', 'Contradicts', 'Qualifies', 'Leads to', 'Explains'];
const familyOf = e => FAMILIES[REL_INFO[e.type]?.[0] || 'flow'];
const isDashed = e => e.dashed ?? !!familyOf(e)[1];
const dashOf = e => (isDashed(e) ? familyOf(e)[1] || '7 5' : 'none');
const T = [
  ['Simple sequential', 'A1,0,0 A2,1,0 A3,2,0 A4,3,0 K,4,0', 'A1>A2 A2>A3 A3>A4 A4>K'],
  ['Extended sequential', 'A1,0,0 A2,1,0 A3,2,0 A4,3,0 A5,4,0 A6,5,0 K,6,0', 'A1>A2 A2>A3 A3>A4 A4>A5 A5>A6 A6>K'],
  ['Bifurcated', 'A1,0,.5 A2,1,.5 A3,2,0 A4,3,0 B1,2,1 B2,3,1 K,4,.5', 'A1>A2 A2>A3 A3>A4 A2>B1 B1>B2 A4>K B2>K'],
  ['Bifurcate-and-merge', 'A1,0,.5 A2,1,0 A3,2,0 B1,1,1 B2,2,1 C1,3,.5 K,4,.5', 'A1>A2 A2>A3 A1>B1 B1>B2 A3>C1 B2>C1 C1>K'],
  [
    'Three-branch convergence',
    'A1,0,1 A2,1,0 A3,2,0 B1,1,1 B2,2,1 C1,1,2 C2,2,2 D1,3,1 K,4,1',
    'A1>A2 A2>A3 A1>B1 B1>B2 A1>C1 C1>C2 A3>D1 B2>D1 C2>D1 D1>K'
  ],
  ['Independent double support', 'A1,0,0 A2,1,0 A3,2,0 B1,0,1 B2,1,1 B3,2,1 K,3,.5', 'A1>A2 A2>A3 B1>B2 B2>B3 A3>K B3>K'],
  ['Independent triple support', 'A1,0,0 A2,1,0 B1,0,1 B2,1,1 C1,0,2 C2,1,2 K,2,1', 'A1>A2 B1>B2 C1>C2 A2>K B2>K C2>K'],
  ['Convergent support', 'A1,0,0 B1,0,1 C1,0,2 D1,1,1 D2,2,1 K,3,1', 'A1>D1 B1>D1 C1>D1 D1>D2 D2>K'],
  ['Joint support', 'A1,0,0 B1,0,1 and,1,.5 C1,2,.5 C2,3,.5 K,4,.5', 'A1>and B1>and and>C1 C1>C2 C2>K'],
  [
    'Sequential with branches',
    'A1,0,1 A2,1,1 A3,2,0 B1,2,1 C1,2,2 D1,3,1 K,4,1',
    'A1>A2 A2>A3 A2>B1 A2>C1 A3>D1 B1>D1 C1>D1 D1>K'
  ],
  [
    'Parallel mechanisms',
    'A1,0,1 A2,1,0 A3,2,0 B1,1,1 B2,2,1 C1,1,2 C2,2,2 K,3,1',
    'A1~A2 A2>A3 A1~B1 B1>B2 A1~C1 C1>C2 A3>K B2>K C2>K'
  ],
  [
    'Multi-stage branch-and-merge',
    'A1,0,.5 A2,1,0 A3,2,0 B1,1,1 B2,2,1 C1,3,.5 C2,4,0 D1,4,1 E1,5,.5 K,6,.5',
    'A1>A2 A2>A3 A1>B1 B1>B2 A3>C1 B2>C1 C1>C2 C1>D1 C2>E1 D1>E1 E1>K'
  ],
  ['Nested argument', 'A1,0,0 A2,1,0 A3,2,0 A4,3,0 K,4,0 B1,1,1.5 B2,2,1.5 B3,3,1.5', 'A1>A2 A2>A3 A3>A4 A4>K B1^A3 B2^A3 B3^A3'],
  ['Accumulative support', 'A1,0,0 A2,0,1 A3,0,2 A4,0,3 B1,1,1.5 K,2,1.5', 'A1>B1 A2>B1 A3>B1 A4>B1 B1>K'],
  ['Necessary-condition chain', 'A1,0,0 A2,1,0 A3,2,0 A4,3,0 K,4,0', 'A1|A2 A2|A3 A3|A4 A4|K'],
  [
    'Sufficient-pathway structure',
    'A1,0,0 A2,1,0 B1,0,1 B2,1,1 C1,0,2 C2,1,2 or,2,1 K,3,1',
    'A1>A2 B1>B2 C1>C2 A2>or B2>or C2>or or>K'
  ],
  [
    'Conditional branch',
    'A1,0,.5 A2,1,.5 Condition1,2,0 A3,3,0 K,4,0 Condition2,2,1 B1,3,1 Alt,4,1',
    'A1>A2 A2~Condition1 Condition1>A3 A3>K A2~Condition2 Condition2>B1 B1>Alt'
  ],
  [
    'Counterargument-and-resolution',
    'A1,0,0 A2,1,0 Counter1,0,1 Challenge,1,1 Resolution1,1,2 Reconciliation,2,2 K,3,1',
    'A1>A2 A2>K Counter1>Challenge Challenge!A2 Resolution1@Challenge Resolution1>Reconciliation Reconciliation>K'
  ],
  [
    'Problem-gap-mechanism-resolution',
    'A1,0,0 A2,1,0 Gap1,2,0 Mechanism1,3,0 Resolution1,4,0 K,5,0',
    'A1>A2 A2~Gap1 Gap1~Mechanism1 Mechanism1=Resolution1 Resolution1>K'
  ],
  [
    'Integrated multi-chain',
    'A1,0,0 A2,1,0 A3,2,0 B1,0,1 B2,1,1 B3,2,1 C1,1,2 C2,2,2 Counter1,1,3 Resolution1,2,3 D1,3,1.5 K,4,1.5',
    'A1>A2 A2>A3 B1>B2 B2>B3 C1>C2 Counter1!C1 Resolution1@Counter1 A3>D1 B3>D1 C2>D1 Resolution1>D1 D1>K'
  ]
];
let puzzle = null,
  reading = null,
  groups = [],
  selection = new Set(),
  clipboard = null,
  filterState = { q: '', type: '' },
  miniVisible = false;
let nodes = [],
  edges = [],
  seq = 1,
  selected = null,
  source = null,
  connecting = false,
  view = { x: 0, y: 0, z: 1 },
  undo = [],
  redo = [],
  editing = null,
  edgeEditing = null,
  space = false,
  drag = null;
function uid() {
  return 'n' + seq++;
}
function eid() {
  return 'e' + seq++;
}
function snapshot() {
  return JSON.stringify({ title: $('name').value, nodes, edges, groups, seq, connectorMode, reading, puzzle });
}
function commit() {
  dismissNotice();
  undo.push(snapshot());
  if (undo.length > 100) undo.shift();
  redo = [];
  updateButtons();
}
function after() {
  persist();
  updateButtons();
  if (!$('review').hidden) drawReview();
  if (!$('reading').hidden) drawReading();
}
function restore(s) {
  sideView = null;
  let d = JSON.parse(s);
  nodes = d.nodes;
  edges = d.edges;
  groups = d.groups || [];
  connectorMode = modeOf(d.connectorMode);
  reading = d.reading || null;
  puzzle = d.puzzle || null;
  seq = d.seq;
  $('name').value = d.title;
  if (!nodes.some(n => n.id === selected)) selected = null;
  source = null;
  connecting = false;
  render();
  after();
}
function persist() {
  if (locked()) return;
  try {
    localStorage.setItem(MAP_KEY, JSON.stringify({ ...JSON.parse(snapshot()), view, labelMode, connectorMode }));
    showSaved(true);
  } catch {
    showSaved(false);
  }
}
function updateButtons() {
  $('undo').disabled = !undo.length;
  $('redo').disabled = !redo.length;
  $('connect').classList.toggle('active', connecting);
  $('selectionOps').hidden = selection.size < 2;
  $('selectionCount').textContent = selection.size + ' selected';
}
function status(s) {
  $('status').textContent = s || '';
}
function transform() {
  hidePeek();
  world.style.setProperty('--ui-scale', Math.min(2.6, 1 / view.z));
  world.style.transform = 'translate(' + view.x + 'px,' + view.y + 'px) scale(' + view.z + ')';
  canvas.style.backgroundSize = 20 * view.z + 'px ' + 20 * view.z + 'px';
  canvas.style.backgroundPosition = view.x + 'px ' + view.y + 'px';
  $('zoom').textContent = Math.round(view.z * 100) + '%';
  display();
  drawMinimap();
  contextUI();
}
function point(x, y) {
  let b = canvas.getBoundingClientRect();
  return { x: (x - b.left - view.x) / view.z, y: (y - b.top - view.y) / view.z };
}
function center() {
  let b = canvas.getBoundingClientRect();
  return point(b.left + b.width / 2, b.top + b.height / 2);
}
function svgEl(tag, attrs) {
  let s = document.createElementNS('http://www.w3.org/2000/svg', tag);
  Object.entries(attrs).forEach(([k, v]) => s.setAttribute(k, v));
  return s;
}
const noteHeights = new Map();
let known = null;
function geom(n) {
  let el = document.getElementById(n.id),
    h = el?.offsetHeight;
  if (h) noteHeights.set(n.id, { text: n.text, height: h, w: n.w });
  else {
    let c = noteHeights.get(n.id);
    if (c?.text === n.text && c.w === n.w) h = c.height;
    else {
      let probe = document.createElement('div');
      probe.className = 'note';
      probe.style.cssText = 'position:fixed;left:-10000px;top:0;visibility:hidden;pointer-events:none;--accent:#777';
      let kind = document.createElement('div');
      kind.className = 'kind';
      kind.append(typeIcon(n.type), n.type);
      let body = document.createElement('div');
      body.className = 'body';
      body.textContent = n.text || (n.answer ? 'What goes here?' : promptFor(n) || 'Double-click to edit');
      probe.style.width = (n.w || 188) + 'px';
      probe.append(kind, body);
      paintNote(probe, n);
      document.body.append(probe);
      h = probe.offsetHeight || 74;
      probe.remove();
      noteHeights.set(n.id, { text: n.text, height: h, w: n.w });
    }
  }
  return { x: n.x, y: n.y, w: n.w || 188, h: Math.max(n.h || 74, h || 74) };
}
