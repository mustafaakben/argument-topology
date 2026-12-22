// ---- Reading: highlight a passage and it becomes notes that remember their source sentence ----
function cleanReading(r) {
  return r && typeof r.text === 'string' && r.text.trim()
    ? { title: String(r.title || '').slice(0, 120), text: r.text.slice(0, 60000) }
    : null;
}
const SAMPLE_READING = {
  title: 'Sample passage',
  text: 'Schools should start later in the morning. Teenagers naturally fall asleep later than adults do, so an early bell cuts into the sleep they need. Tired students find it harder to concentrate and to remember what they have learned.\n\nSome parents object that a later start makes the journey to work more difficult. Supervised early opening would let families keep their schedules without moving the first lesson. For these reasons, the first lesson should not begin before nine.'
};
let readingEdit = false;
function sentencesOf(text) {
  let parts;
  if (window.Intl?.Segmenter)
    parts = [...new Intl.Segmenter('en', { granularity: 'sentence' }).segment(text)].map(p => [p.index, p.segment]);
  else parts = [...text.matchAll(/[^.!?\n]+[.!?]*["'”’)]*\s*|\n+/g)].map(m => [m.index, m[0]]);
  return parts
    .filter(([, s]) => s.trim())
    .map(([i, s]) => {
      const lead = s.length - s.trimStart().length;
      return { s: i + lead, e: i + lead + s.trim().length };
    });
}
function readingMarks() {
  return nodes
    .filter(n => n.quote)
    .map(n => ({ n, s: reading.text.indexOf(n.quote) }))
    .filter(m => m.s >= 0)
    .map(m => ({ ...m, e: m.s + m.n.quote.length }));
}
function drawReading() {
  const box = $('reading'),
    old = box.querySelector('.readText')?.scrollTop || 0,
    head = uiText('div', '', 'reviewHead'),
    close = uiAction('✕', () => toggleReading(false));
  close.setAttribute('aria-label', 'Close reading');
  if (!reading || readingEdit) {
    if (box.querySelector('textarea')) return;
    head.append(uiText('strong', reading ? 'Edit the reading' : 'Start from a reading'), close);
    const title = document.createElement('input'),
      text = document.createElement('textarea'),
      row = uiText('div', '', 'reviewRow'),
      go = uiAction('Start highlighting', () => {
        const t = text.value
          .replace(/\r/g, '')
          .replace(/([^\n.!?:;"”])\n(?=[a-z])/g, '$1 ')
          .trim();
        if (!t) {
          text.focus();
          return;
        }
        commit();
        reading = cleanReading({ title: title.value.trim(), text: t });
        readingEdit = false;
        box.replaceChildren();
        render();
        after();
      });
    title.placeholder = 'Title or source (optional)';
    title.setAttribute('aria-label', 'Title or source');
    title.maxLength = 120;
    title.value = reading?.title || '';
    text.placeholder = 'Paste a paragraph or an article here';
    text.setAttribute('aria-label', 'Reading text');
    text.maxLength = 60000;
    text.value = reading?.text || '';
    go.className = 'primary';
    row.append(go);
    if (reading)
      row.append(
        uiAction('Cancel', () => {
          readingEdit = false;
          box.replaceChildren();
          drawReading();
        })
      );
    else
      row.append(
        uiAction('Use a sample', () => {
          title.value = SAMPLE_READING.title;
          text.value = SAMPLE_READING.text;
          go.focus();
        })
      );
    box.replaceChildren(head, title, text, row);
    return;
  }
  const more = uiAction('•••', e =>
    popup(e, [
      [
        'Edit the text',
        () => {
          readingEdit = true;
          box.replaceChildren();
          drawReading();
        }
      ],
      [
        'Remove the reading · keep notes',
        () => {
          commit();
          reading = null;
          nodes.forEach(n => delete n.quote);
          box.replaceChildren();
          toggleReading(false);
          render();
          after();
        }
      ]
    ])
  );
  more.setAttribute('aria-label', 'Reading options');
  head.append(uiText('strong', reading.title || 'Reading'), more, close);
  const body = uiText('div', '', 'readText'),
    marks = readingMarks(),
    lines = sentencesOf(reading.text),
    cuts = [...new Set([0, reading.text.length, ...lines.flatMap(l => [l.s, l.e]), ...marks.flatMap(m => [m.s, m.e])])].sort(
      (a, b) => a - b
    );
  for (let i = 0; i + 1 < cuts.length; i++) {
    const s = cuts[i],
      e = cuts[i + 1],
      span = uiText('span', reading.text.slice(s, e)),
      mark = marks.filter(m => m.s <= s && m.e >= e).sort((a, b) => a.e - a.s - (b.e - b.s))[0],
      line = lines.findIndex(l => l.s <= s && l.e >= e);
    span.dataset.at = s;
    if (mark) {
      span.className = 'readMark';
      span.dataset.id = mark.n.id;
      span.style.setProperty('--tone', TYPES[mark.n.type]);
      span.title = mark.n.type + ' · show on the map';
    }
    if (line >= 0) span.dataset.line = line;
    body.append(span);
  }
  body.onpointerover = e => {
    const l = e.target.dataset?.line;
    body.querySelectorAll('.over').forEach(x => x.classList.remove('over'));
    if (l !== undefined && !e.target.dataset.id && getSelection().isCollapsed)
      body.querySelectorAll('[data-line="' + l + '"]:not(.readMark)').forEach(x => x.classList.add('over'));
  };
  body.onpointerleave = () => body.querySelectorAll('.over').forEach(x => x.classList.remove('over'));
  const choose = (s, e, x, y) => {
    const raw = reading.text.slice(s, e),
      lead = raw.length - raw.trimStart().length,
      quote = raw.trim();
    if (quote.length < 2) return;
    finishEdit();
    typePicker(x, y, t => addFromReading(quote, t));
    body.dataset.last = s + lead;
  };
  const press = (span, x, y) => {
    if (!span?.dataset) return;
    if (span.dataset.id) {
      focusNote(span.dataset.id);
      return;
    }
    if (span.dataset.line !== undefined) {
      const l = lines[span.dataset.line];
      choose(l.s, l.e, x, y);
    }
  };
  body.onclick = ev => {
    const sel = getSelection();
    if (!sel.isCollapsed && body.contains(sel.anchorNode) && body.contains(sel.focusNode)) {
      const r = sel.getRangeAt(0),
        at = (node, o) => {
          const p = node.nodeType === 3 ? node.parentElement : node;
          return node.nodeType === 3
            ? +p.dataset.at + o
            : p === body
              ? +body.childNodes[o]?.dataset.at || (o ? reading.text.length : 0)
              : +p.dataset.at + (o ? p.textContent.length : 0);
        };
      choose(at(r.startContainer, r.startOffset), at(r.endContainer, r.endOffset), ev.clientX, ev.clientY + 12);
      return;
    }
    press(ev.target.closest('[data-at]'), ev.clientX, ev.clientY + 12);
  };
  // The passage is one tab stop. Buttons inside it would stop people selecting words with the mouse.
  body.tabIndex = 0;
  body.setAttribute('role', 'group');
  body.setAttribute('aria-label', 'Reading text. Use the up and down arrows to choose a sentence and Enter to add it.');
  let at = -1;
  body.onkeydown = ev => {
    if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
      ev.preventDefault();
      at = Math.max(0, Math.min(lines.length - 1, at + (ev.key === 'ArrowDown' ? 1 : -1)));
      body.querySelectorAll('.over').forEach(x => x.classList.remove('over'));
      const parts = body.querySelectorAll('[data-line="' + at + '"]');
      parts.forEach(x => x.classList.add('over'));
      parts[0]?.scrollIntoView({ block: 'nearest' });
      $('announce').textContent =
        (parts[0]?.dataset.id ? 'Already on the map: ' : '') + reading.text.slice(lines[at].s, lines[at].e);
    } else if ((ev.key === 'Enter' || ev.key === ' ') && at >= 0) {
      ev.preventDefault();
      const span = body.querySelector('[data-line="' + at + '"]'),
        b = span.getBoundingClientRect();
      press(span, b.left + 20, b.bottom + 4);
    }
  };
  box.replaceChildren(head, body, uiText('p', '', 'readHint'));
  body.scrollTop = old;
  markReading();
}
function readTarget() {
  const n = nodes.find(n => n.id === selected);
  return selection.size === 1 ? n : null;
}
function markReading() {
  const box = $('reading'),
    hint = box?.querySelector('.readHint');
  if (!hint || box.hidden) return;
  const n = readTarget();
  let first = null;
  box.querySelectorAll('.readMark').forEach(s => {
    const on = s.dataset.id === n?.id;
    s.classList.toggle('on', on);
    if (on) first ??= s;
  });
  if (first) {
    const b = box.querySelector('.readText').getBoundingClientRect(),
      r = first.getBoundingClientRect();
    if (r.top < b.top || r.bottom > b.bottom) first.scrollIntoView({ block: 'center' });
  }
  hint.replaceChildren();
  if (n)
    hint.append(
      'New highlights connect to ',
      uiText('b', '“' + (n.text || n.type).slice(0, 46) + ((n.text || '').length > 46 ? '…' : '') + '”'),
      ' ',
      uiAction('Unlink', () => select(null))
    );
  else hint.append('Click a sentence, or select a few words, to add it to the map.');
}
function readLink(type, target) {
  if (type === 'Conclusion') return target.type === 'Conclusion' ? null : ['Leads to', false];
  if (type === 'Claim') return target.type === 'Conclusion' ? ['Leads to', true] : null;
  const rel = {
    Premise: 'Supports',
    Evidence: 'Supports',
    Counterargument: 'Contradicts',
    Resolution: 'Resolves',
    Mechanism: 'Explains',
    Condition: 'Qualifies',
    Question: 'Relates to'
  }[type];
  return rel ? [rel, true] : null;
}
function addFromReading(quote, type) {
  if (depth < 2) setDepth(2, false);
  const target = readTarget(),
    link = target && readLink(type, target);
  commit();
  const p = center(),
    r = link && geom(target),
    spot = link ? { x: link[1] ? r.x - 232 - 96 : r.x + r.w + 96, y: r.y } : { x: p.x - 116, y: p.y - 60 };
  const text = quote.replace(/\s+/g, ' '),
    made = { id: uid(), argument: target?.argument || argumentAt(spot), type, text, quote, w: 232, x: spot.x, y: spot.y };
  Object.assign(made, freePoint(spot, 232, geom(made).h));
  nodes.push(made);
  if (link)
    edges.push({ id: eid(), from: link[1] ? made.id : target.id, to: link[1] ? target.id : made.id, type: link[0], label: '' });
  tick('add');
  select(link ? target.id : made.id);
  render();
  after();
  const g = geom(made),
    x = g.x * view.z + view.x,
    y = g.y * view.z + view.y;
  if (x < 8 || y < 8 || x + g.w * view.z > canvas.clientWidth - 8 || y + g.h * view.z > canvas.clientHeight - 70) fit();
}
function toggleReading(on = $('reading').hidden) {
  if (locked()) return;
  const was = !$('reading').hidden;
  if (on === was) return;
  finishEdit();
  if (on) toggleReview(false);
  $('reading').hidden = !on;
  readingEdit = false;
  $('reading').replaceChildren();
  if (on) {
    drawReading();
    $('reading').querySelector('textarea')?.focus();
  }
  const b = nodes.length && boundsOf([...visualGeometry().values()]);
  transform();
  if (b && (view.x + (b.x + b.w) * view.z > canvas.clientWidth || view.x + b.x * view.z < 0)) fit();
}
$('startReading').onclick = () => toggleReading(true);
$('galleryReading').onclick = () => {
  $('gallery').close();
  toggleReading(true);
};
