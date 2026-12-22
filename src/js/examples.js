// ---- Examples live in a separate JSON file. Load it once and this browser remembers it. ----
const EXAMPLES_KEY = 'argument-topology-examples';
let packs = [],
  galMode = 'blank';
function isExamples(raw) {
  try {
    return JSON.parse(raw).format === 'argument-examples-v1';
  } catch {
    return false;
  }
}
function cleanPack(d) {
  if (d?.format !== 'argument-examples-v1' || !Array.isArray(d.examples)) throw Error('not examples');
  const examples = d.examples.slice(0, 400).flatMap(e => {
    const t = T.find(t => t[0] === e?.template);
    if (!t || !e.notes || typeof e.notes !== 'object') return [];
    const notes = {};
    for (const n of templateOf(t).nodes)
      if (typeof e.notes[n.slot] === 'string' && e.notes[n.slot].trim()) notes[n.slot] = e.notes[n.slot].trim().slice(0, 600);
    return Object.keys(notes).length ? [{ template: t[0], title: String(e.title || t[0]).slice(0, 80), notes }] : [];
  });
  if (!examples.length) throw Error('no examples');
  return { title: String(d.title || 'Examples').slice(0, 60), examples };
}
try {
  packs = JSON.parse(localStorage.getItem(EXAMPLES_KEY) || '[]').map(p => cleanPack({ ...p, format: 'argument-examples-v1' }));
} catch {
  packs = [];
}
function storePacks() {
  try {
    localStorage.setItem(EXAMPLES_KEY, JSON.stringify(packs));
    return true;
  } catch {
    return false;
  }
}
function addExamples(raw) {
  const p = cleanPack(JSON.parse(raw));
  packs = [...packs.filter(x => x.title !== p.title), p];
  galMode = 'example';
  const kept = storePacks();
  notifyChange(p.examples.length + ' examples loaded' + (kept ? '' : ' for this session only'), []);
  return p;
}
function examplesFor(name) {
  const own = mine.find(m => 'mine:' + m.id === name);
  if (own) return own.words ? [{ title: own.name, notes: Object.fromEntries(own.nodes.map(n => [n.slot, n.text])) }] : [];
  return packs.flatMap(p => p.examples.filter(e => e.template === name));
}
function exampleFor(tpl) {
  if (keepOn()) return null;
  const list = galMode === 'example' ? examplesFor(tpl.name) : [];
  return list[tpl.name === galPick ? galEx % Math.max(1, list.length) : 0] || null;
}
function withExample(tpl, ex = exampleFor(tpl)) {
  if (keepOn()) return reshaped(tpl).tpl;
  return ex ? { ...tpl, nodes: tpl.nodes.map(n => ({ ...n, text: ex.notes[n.slot] ?? n.text })) } : tpl;
}
function drawPacks() {
  const any = packs.length || mine.some(m => m.words);
  $('galMode').hidden = !any;
  if (!any) galMode = 'blank';
  document.querySelectorAll('#galMode button').forEach(b => {
    b.setAttribute('aria-pressed', String(b.dataset.mode === galMode));
    b.onclick = () => {
      galMode = b.dataset.mode;
      drawGallery();
    };
  });
  const box = $('galPacks');
  box.replaceChildren();
  if (packs.length)
    box.append(
      uiAction(packs.length === 1 ? packs[0].title + ' ▾' : packs.length + ' example sets ▾', e => {
        const b = e.currentTarget.getBoundingClientRect();
        packMenu(b);
      })
    );
}
async function packMenu() {
  const names = packs.map(p => p.title).join(', '),
    r = await ask({
      title: 'Remove loaded examples?',
      message: names + '. The JSON file itself is not deleted, so you can load it again.',
      ok: 'Remove'
    });
  if (r) {
    packs = [];
    storePacks();
    drawGallery();
  }
}
$('loadExamples').onclick = () => {
  $('examplesInput').value = '';
  $('examplesInput').click();
};
$('examplesInput').onchange = async () => {
  const f = $('examplesInput').files[0];
  if (!f) return;
  try {
    const raw = await f.text();
    if (isTemplates(raw)) addTemplates(JSON.parse(raw).templates);
    else addExamples(raw);
    drawGallery();
  } catch {
    await ask({
      title: 'These examples could not be loaded',
      message: 'Choose an examples file, such as argument-examples.json.',
      ok: 'OK'
    });
  }
};
