// ---- Check: structural questions, never a verdict on whether the argument is right ----
let reviewSkips = new Set();
function addFor(target, type, rel, toRight = false) {
  const n = nodes.find(n => n.id === target);
  if (!n) return;
  focusNote(target);
  const side = type === 'Counterargument' ? 'bottom' : type === 'Evidence' ? 'top' : 'left',
    r = geom(n);
  finishEdit();
  commit();
  const v = vectors[side],
    spot = freePoint(
      toRight
        ? { x: r.x + r.w + 120, y: r.y }
        : { x: v[0] ? r.x - 276 : r.x, y: v[1] ? (v[1] < 0 ? r.y - 170 : r.y + r.h + 84) : r.y },
      188,
      86
    );
  const made = { id: uid(), argument: n.argument, type, text: '', ...spot };
  nodes.push(made);
  edges.push({ id: eid(), from: made.id, to: target, type: rel, label: '' });
  tick('add');
  select(made.id);
  render();
  after();
  edit(made.id);
}
function findQuestions() {
  const out = [],
    into = id => edges.filter(e => e.to === id),
    fam = e => REL_INFO[e.type]?.[0],
    type = id => nodes.find(n => n.id === id)?.type;
  const say = (rule, n, title, hint, fix) => out.push({ key: rule + (n?.id || ''), n, title, hint, fix });
  if (!nodes.length) return out;
  const blanks = nodes.filter(n => !n.text.trim());
  if (blanks.length)
    say(
      'blank',
      null,
      blanks.length === 1 ? 'One note is still empty' : blanks.length + ' notes are still empty',
      ASK[blanks[0].type] || 'Write it, or remove it.',
      [blanks.length === 1 ? 'Write it' : 'Write the next one', () => startWriter()]
    );
  const ends = nodes.filter(n => n.type === 'Conclusion'),
    main = ends[0] || nodes.filter(n => n.type === 'Claim').sort((a, b) => into(b.id).length - into(a.id).length)[0];
  if (!ends.length && nodes.length > 2)
    say('end', null, 'Where does this lead?', 'There is no conclusion yet.', [
      'Add a conclusion',
      () => {
        const spot = beside();
        add({ x: spot.x - 120, y: spot.y }, 'Conclusion');
      }
    ]);
  for (const n of nodes) {
    const incoming = into(n.id),
      touching = edges.some(e => e.from === n.id || e.to === n.id);
    if (!n.text.trim()) continue;
    if (!touching && nodes.length > 1) {
      say('loose', n, 'How does this fit in?', 'It is not connected to anything.', [
        'Connect it',
        () => {
          focusNote(n.id);
          beginConnect(n.id);
        }
      ]);
      continue;
    }
    if (['Claim', 'Conclusion', 'Hypothesis'].includes(n.type) && !incoming.some(e => ['support', 'flow'].includes(fam(e))))
      say('why', n, 'Why should someone accept this?', 'Nothing supports it yet.', [
        'Add a reason',
        () => addFor(n.id, 'Premise', 'Supports')
      ]);
    if (
      n.type === 'Counterargument' &&
      !incoming.some(e => ['Resolves', 'Contradicts', 'Qualifies'].includes(e.type)) &&
      !edges.some(e => e.from === n.id && type(e.to) === 'Resolution')
    )
      say('reply', n, 'How would you answer this?', 'The objection has no reply yet.', [
        'Add a reply',
        () => addFor(n.id, 'Resolution', 'Resolves')
      ]);
    if (n.type === 'Question' && !incoming.length) say('open', n, 'Can you answer this yet?', 'The question is still open.');
    if (n.text.trim().split(/\s+/).length > 45)
      say('long', n, 'Is this more than one idea?', 'Shorter notes are easier to follow and to challenge.', [
        'Edit',
        () => {
          focusNote(n.id);
          edit(n.id);
        }
      ]);
  }
  if (main && nodes.length > 2) {
    if (!nodes.some(n => n.type === 'Evidence'))
      say('proof', null, 'What could you point to?', 'There is no evidence on the map yet.', [
        'Add evidence',
        () => addFor((nodes.find(n => n.type === 'Premise') || main).id, 'Evidence', 'Supports')
      ]);
    if (!nodes.some(n => n.type === 'Counterargument'))
      say('critic', null, 'What would a critic say?', 'No objection has been considered.', [
        'Add an objection',
        () => addFor(main.id, 'Counterargument', 'Contradicts')
      ]);
  }
  const chain = edges.filter(e => ['support', 'flow'].includes(fam(e)) && e.type !== 'Relates to'),
    loop = chain.find(e => reach(e.to, chain, 'down').has(e.from));
  if (loop)
    say(
      'loop',
      nodes.find(n => n.id === loop.from),
      'Is this going in a circle?',
      'This idea ends up supporting itself.'
    );
  return out.filter(q => !reviewSkips.has(q.key));
}
function drawReview() {
  if (cmp) {
    drawCompare();
    return;
  }
  const box = $('review'),
    list = findQuestions(),
    scroll = box.scrollTop,
    head = uiText('div', '', 'reviewHead');
  const close = uiAction('✕', () => toggleReview(false));
  close.setAttribute('aria-label', 'Close');
  head.append(uiText('strong', 'Check my argument'), close);
  box.replaceChildren(head);
  if (!nodes.length) {
    box.append(uiText('p', 'Add a few notes and questions will appear here.'));
    return;
  }
  box.append(
    uiText(
      'p',
      list.length
        ? list.length +
            (list.length === 1 ? ' question' : ' questions') +
            ' to think about. These look at structure, not at whether you are right.'
        : 'No open questions. Try presenting it to someone who disagrees.'
    )
  );
  for (const q of list) {
    const card = document.createElement('article');
    card.style.setProperty('--tone', TYPES[q.n?.type] || '#6254b9');
    card.append(uiText('strong', q.title));
    if (q.n?.text) {
      const go = uiAction('“' + q.n.text.slice(0, 70) + (q.n.text.length > 70 ? '…' : '') + '”', () => focusNote(q.n.id));
      go.className = 'quote';
      go.title = 'Show on the map';
      card.append(go);
    }
    card.append(uiText('small', q.hint));
    const row = uiText('div', '', 'reviewRow');
    if (q.fix) {
      const b = uiAction(q.fix[0], q.fix[1]);
      b.className = 'fix';
      row.append(b);
    } else if (q.n)
      row.append(
        Object.assign(
          uiAction('Show', () => focusNote(q.n.id)),
          { className: 'fix' }
        )
      );
    row.append(
      uiAction('Skip', () => {
        reviewSkips.add(q.key);
        drawReview();
      })
    );
    card.append(row);
    box.append(card);
  }
  box.scrollTop = scroll;
}
function toggleReview(on = $('review').hidden) {
  if (cmp) {
    if (!on) endCompare();
    return;
  }
  $('review').hidden = !on;
  $('check').setAttribute('aria-pressed', String(on));
  $('check').classList.toggle('active', on);
  if (on) drawReview();
  transform();
  const b = nodes.length && boundsOf([...visualGeometry().values()]);
  if (on && b && view.x + (b.x + b.w) * view.z > canvas.clientWidth) fit();
}
$('check').onclick = () => {
  if (cmp) endCompare();
  toggleReading(false);
  toggleReview();
};
// The embedded font arrives a moment after first paint, so measure notes again once it is ready.
document.fonts
  ?.load('15px Inter')
  .then(() => {
    noteHeights.clear();
    if (pres) drawEdges();
    else if (!editing && !drag) render();
  })
  .catch(() => {});
