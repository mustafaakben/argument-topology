// ---- My templates: saved in this browser, and carried inside pages you share ----
const MINE_KEY = 'argument-topology-templates';
function cleanTemplate(t) {
  if (!t || !Array.isArray(t.nodes) || !t.nodes.length || !Array.isArray(t.edges)) return null;
  const seen = new Set(),
    ns = t.nodes.slice(0, 200).flatMap(n => {
      const slot = String(n?.slot || '');
      if (!/^\w{1,24}$/.test(slot) || seen.has(slot)) return [];
      seen.add(slot);
      return [
        {
          slot,
          type: Object.hasOwn(TYPES, n.type) ? n.type : 'Note',
          x: Number.isFinite(n.x) ? n.x : 0,
          y: Number.isFinite(n.y) ? n.y : 0,
          text: String(n.text || '').slice(0, 1000)
        }
      ];
    });
  if (!ns.length) return null;
  return {
    id: /^[\w-]{1,40}$/.test(t.id) ? t.id : Math.random().toString(36).slice(2, 10),
    name: String(t.name || 'My template').slice(0, 60),
    when: String(t.when || '').slice(0, 120),
    words: !!t.words,
    nodes: ns,
    edges: t.edges
      .slice(0, 600)
      .filter(e => e && seen.has(e.from) && seen.has(e.to) && e.from !== e.to)
      .map(e => ({
        from: e.from,
        to: e.to,
        type: REL.includes(e.type) ? e.type : 'Supports',
        label: String(e.label || '').slice(0, 80)
      }))
  };
}
let mine = [];
try {
  mine = JSON.parse(localStorage.getItem(MINE_KEY) || '[]')
    .map(cleanTemplate)
    .filter(Boolean);
} catch {
  mine = [];
}
// Templates that arrive inside a shared page are shown there, and only stored if the person saves something of their own.
if (EMBED?.templates) for (const t of EMBED.templates.map(cleanTemplate)) if (t && !mine.some(m => m.id === t.id)) mine.push(t);
function storeMine() {
  try {
    localStorage.setItem(MINE_KEY, JSON.stringify(mine));
    return true;
  } catch {
    return false;
  }
}
function isTemplates(raw) {
  try {
    return JSON.parse(raw).format === 'argument-templates-v1';
  } catch {
    return false;
  }
}
function addTemplates(list) {
  const add = (Array.isArray(list) ? list : []).map(cleanTemplate).filter(Boolean);
  if (!add.length) throw Error('no templates');
  mine = [...mine.filter(m => !add.some(a => a.id === m.id)), ...add];
  galGroup = 'mine';
  galPick = 'mine:' + add[0].id;
  // Show the words straight away when the templates come with some.
  if (add.some(t => t.words)) galMode = 'example';
  storeMine();
  notifyChange(add.length + (add.length === 1 ? ' template added' : ' templates added'), []);
}
function mineTemplate(m) {
  return {
    name: 'mine:' + m.id,
    title: m.name,
    group: 'mine',
    when: m.when || 'Saved by you',
    real: true,
    nodes: m.nodes.map(n => ({ ...n, text: n.type === 'Junction' ? n.text : '' })),
    edges: m.edges
  };
}
function captureTemplate(name, when, words, pool) {
  const b = boundsOf(pool.map(geom)),
    slot = new Map(pool.map((n, i) => [n.id, 'S' + (i + 1)]));
  return cleanTemplate({
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    name,
    when,
    words,
    nodes: pool.map(n => ({
      slot: slot.get(n.id),
      type: n.type,
      x: (n.x - b.x) / 252,
      y: (n.y - b.y) / 140,
      text: words || n.type === 'Junction' ? n.text || n.answer || '' : ''
    })),
    edges: edges
      .filter(e => slot.has(e.from) && slot.has(e.to))
      .map(e => ({ from: slot.get(e.from), to: slot.get(e.to), type: e.type, label: e.label }))
  });
}
let minePool = [];
function openMine() {
  finishEdit();
  const pick = selectedNodes();
  minePool = pick.length > 1 ? pick : nodes;
  if (minePool.length < 2) {
    status('Add at least two notes first.');
    return;
  }
  $('mineName').value = $('name').value === 'Untitled argument' ? '' : $('name').value;
  $('mineWhen').value = '';
  $('mineWords').checked = false;
  $('mineDialog').showModal();
  $('mineName').select();
}
$('mineSave').onclick = () => {
  const name = $('mineName').value.trim();
  if (!name) {
    $('mineName').focus();
    return;
  }
  const t = captureTemplate(name, $('mineWhen').value.trim(), $('mineWords').checked, minePool);
  mine.unshift(t);
  const kept = storeMine();
  $('mineDialog').close();
  notifyChange('Saved to My templates' + (kept ? '' : ' for this session only'), [
    [
      'See it',
      () => {
        galGroup = 'mine';
        galPick = 'mine:' + t.id;
        openGallery();
      }
    ]
  ]);
};
for (const id of ['mineName', 'mineWhen'])
  $(id).onkeydown = e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      $('mineSave').click();
    }
  };
async function mineMenu(m) {
  const r = await ask({
    title: '“' + m.name + '”',
    message: 'Save this template as a file to send to someone, or delete it from this browser.',
    ok: 'Delete',
    alt: 'Save as a file'
  });
  if (r === 'alt')
    downloadObject(
      { format: 'argument-templates-v1', templates: [m] },
      m.name.replace(/[\\/:*?"<>|]+/g, '').replace(/\s+/g, '-') + '-template.json'
    );
  else if (r === 'ok') {
    mine = mine.filter(x => x !== m);
    galPick = 'Simple sequential';
    storeMine();
    drawGallery();
  }
}
