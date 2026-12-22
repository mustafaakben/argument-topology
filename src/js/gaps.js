// ---- gaps: hide a note's text for a class to work out ----
const isGap = n => !!n.answer && !n.text.trim();
function toggleGaps() {
  const list = selectedNodes().filter(n => n.text.trim());
  if (!list.length) {
    status('Select a note with text first.');
    return;
  }
  finishEdit();
  commit();
  for (const n of list) {
    n.answer = n.text;
    n.text = '';
  }
  render();
  after();
  notifyChange(list.length === 1 ? 'Text hidden · reveal it any time' : list.length + ' notes hidden');
}
async function revealGap(n) {
  if (!n.text.trim()) {
    commit();
    n.text = n.answer;
    delete n.answer;
    render();
    after();
    return;
  }
  if ((await ask({ title: 'Suggested answer', message: n.answer, ok: 'Use this answer', alt: 'Keep mine' })) === 'ok') {
    commit();
    n.text = n.answer;
    delete n.answer;
    render();
    after();
  }
}
function revealedGap(n) {
  return !pres || pres.i >= pres.order.length || pres.order.slice(0, pres.i + 1).filter(id => id === n.id).length > 1;
}
function paintGaps() {
  let changed = false;
  for (const n of nodes)
    if (isGap(n)) {
      const el = $(n.id),
        body = el?.querySelector('.body'),
        shown = revealedGap(n),
        t = shown ? n.answer : 'What goes here?';
      if (body && body.textContent !== t) {
        body.textContent = t;
        el.classList.toggle('blank', !shown);
        el.classList.toggle('revealed', shown);
        changed = true;
      }
    }
  if (changed) drawEdges();
}
function presentFull() {
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen?.().catch(() => {});
}
$('presFull').onclick = e => {
  presentFull();
  e.currentTarget.blur();
};
