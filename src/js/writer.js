// ---- Guided writing: one note at a time, starting with the point you want to make ----
let writer = null;
function promptFor(n, links = edges, id = n.id) {
  if (n.type === 'Claim' && links.some(e => e.to === id && e.type !== 'Contradicts') && links.some(e => e.from === id))
    return 'Which means…';
  if (n.type === 'Claim' && links.some(e => e.to === id)) return 'So…';
  return ASK[n.type];
}
function startWriter(ids = nodes.map(n => n.id)) {
  const blank = ids.filter(id => {
    const n = nodes.find(n => n.id === id);
    return n && !n.text.trim() && !n.answer;
  });
  if (!blank.length) {
    status('There are no empty notes to write.');
    return;
  }
  endWhatIf();
  finishEdit();
  hideMenu();
  stopZoom();
  morph?.();
  setDepth(2, false);
  dismissNotice();
  toggleReview(false);
  toggleReading(false);
  const order = buildOrder(blank),
    end = id => nodes.find(n => n.id === id).type === 'Conclusion';
  writer = { list: [...order.filter(end), ...order.filter(id => !end(id))], i: 0, all: ids };
  document.body.classList.add('writing');
  $('writer').hidden = false;
  showWriter();
}
function writerNote() {
  return nodes.find(n => n.id === writer.list[writer.i]);
}
function keepWriting() {
  const n = writerNote(),
    t = $('wrText').value.trim();
  if (n && n.text !== t) {
    commit();
    n.text = t;
    render();
    after();
  }
}
function showWriter() {
  writer.list = writer.list.filter(id => nodes.some(n => n.id === id));
  if (!writer.list.length) {
    endWriter();
    return;
  }
  writer.i = Math.max(0, Math.min(writer.i, writer.list.length - 1));
  const n = writerNote(),
    say = t => '“' + (t.length > 70 ? t.slice(0, 70) + '…' : t) + '”',
    out = edges.find(e => e.from === n.id),
    to = out && nodes.find(x => x.id === out.to),
    from = edges.find(e => e.to === n.id && e.type !== 'Contradicts'),
    before = from && nodes.find(x => x.id === from.from);
  const verb =
    {
      Supports: 'It should support',
      Contradicts: 'It challenges',
      Resolves: 'It answers',
      'Leads to': 'It leads to',
      Explains: 'It explains'
    }[out?.type] || 'It connects to';
  $('wrType').replaceChildren(typeIcon(n.type, TYPES[n.type]), n.type);
  $('wrCount').textContent = writer.i + 1 + ' of ' + writer.list.length;
  $('wrHint').textContent =
    n.type === 'Conclusion'
      ? 'Start with your main point, in one sentence.'
      : [before?.text ? 'It follows from ' + say(before.text) + '.' : '', to?.text ? verb + ' ' + say(to.text) + '.' : '']
          .filter(Boolean)
          .join(' ') || ABOUT[n.type] + '.';
  const t = $('wrText');
  t.value = n.text;
  t.placeholder = promptFor(n) || '';
  $('wrBack').disabled = !writer.i;
  $('wrNext').textContent = writer.i === writer.list.length - 1 ? 'Finish' : 'Next';
  select(n.id);
  t.focus();
  const near = new Set([n.id, ...edges.filter(e => e.from === n.id || e.to === n.id).flatMap(e => [e.from, e.to])]);
  glideTo(nodes.filter(x => near.has(x.id)).map(geom), 1.2);
}
function stepWriter(d) {
  keepWriting();
  if (d > 0 && writer.i >= writer.list.length - 1) {
    const left = writer.list.filter(id => !nodes.find(n => n.id === id)?.text.trim()).length;
    endWriter();
    fit();
    notifyChange(
      left ? left + (left === 1 ? ' note is' : ' notes are') + ' still empty' : 'Every note is written',
      [left ? ['Continue', () => startWriter()] : ['Check my argument', () => toggleReview(true)]],
      8000
    );
    return;
  }
  writer.i += d;
  showWriter();
}
function endWriter() {
  if (!writer) return;
  keepWriting();
  cancelAnimationFrame(glide);
  writer = null;
  document.body.classList.remove('writing');
  $('writer').hidden = true;
  select(null);
}
$('wrNext').onclick = () => stepWriter(1);
$('wrBack').onclick = () => stepWriter(-1);
$('wrDone').onclick = () => {
  endWriter();
  fit();
};
$('wrText').onkeydown = e => {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
    e.preventDefault();
    stepWriter(1);
  } else if (e.key === 'Escape') {
    e.preventDefault();
    e.stopPropagation();
    endWriter();
    fit();
  }
};
