function palette() {
  finishEdit();
  hideMenu();
  const q = $('cmdInput'),
    list = $('cmdList'),
    actions = [
      ['New argument', () => newArgument()],
      ['Browse arguments', () => argumentsMenu(120, 70)],
      ['Present step by step', () => startPresent()],
      ['Check my argument', () => toggleReview(true)],
      ['Write empty notes step by step', () => startWriter()],
      ['What if this is wrong?', () => startWhatIf()],
      ['Add note', () => $('add').click()],
      ['Connect notes', () => beginConnect(selected)],
      ['Templates', () => $('templates').click()],
      ['Change the structure, keep my words', () => openReshape()],
      ['Find or filter notes', openFind],
      ['Auto layout', () => $('layout').click()],
      ['Two sides, for and against', () => autoLayout('sides')],
      ['Arrow styles', () => connectorMenu(120, 70)],
      ['Display and interaction', () => optionsMenu(120, 70)],
      ['Pan tool', () => setHand(!handMode)],
      ['Fit all notes', fit],
      ['Show the gist', () => setDepth(0)],
      ['Show main reasons', () => setDepth(1)],
      ['Show everything', () => setDepth(2)],
      ['Toggle minimap', toggleMinimap],
      ['Full screen', fullScreen],
      ['Undo', undoAction],
      ['Redo', redoAction],
      ['Save version', () => openHistory(true)],
      ['Version history', () => openHistory()],
      ['Open file', openFile],
      ['Save file', saveFile],
      ['Share as a web page', openShare],
      ['Save as my template', () => openMine()],
      ['Turn into a puzzle', () => askPuzzle()],
      ['Type an argument as text', openText],
      ['Start from a reading', () => toggleReading(true)],
      ['Copy as text', copyOutline],
      ['Print or save as PDF', printMap],
      ['Compare with another map', pickCompare],
      ['Turn selection into gaps', () => toggleGaps()],
      ['Send to an AI assistant', () => openExchange()],
      ['Paste an AI reply', () => openExchange(true)],
      ['Paste notes', () => pasteSubgraph()],
      ['Legend', toggleLegend],
      ['Quick guide', () => showGuide(true)],
      ['Export SVG', () => exportImage('svg')],
      ['Export PNG', () => exportImage('png')],
      ['Select all notes', () => setSelection(nodes.map(n => n.id))],
      ['Expand all groups', expandAll],
      ['Keyboard shortcuts', help],
      ['Clear all notes…', clearCanvas]
    ];
  if (selected)
    actions.unshift(
      ['Edit selected note', () => edit(selected)],
      ['Focus pathway', () => focusOn(selected, 'all')],
      ['Duplicate selection', duplicateSelection],
      ['Pin or unpin', pinSelection],
      [
        'Change note type',
        () =>
          typeMenu(
            120,
            70,
            nodes.find(n => n.id === selected)
          )
      ]
    );
  if (selection.size > 1)
    actions.unshift(['Group selection', () => makeGroup()], ['Align or distribute', () => alignmentMenu(120, 70)]);
  for (const n of nodes) actions.push(['Go to ' + n.type + ' · ' + (n.text || 'Blank note'), () => focusNote(n.id)]);
  let index = 0,
    buttons = [];
  function mark() {
    buttons.forEach((b, i) => b.classList.toggle('chosen', i === index));
    buttons[index]?.scrollIntoView?.({ block: 'nearest' });
  }
  q.oninput = () => {
    const test = q.value.trim().toLowerCase().split(/\s+/);
    buttons = actions
      .filter(([name]) => test.every(w => name.toLowerCase().includes(w)))
      .slice(0, 100)
      .map(([label, fn]) =>
        uiAction(label, () => {
          $('commands').close();
          fn();
        })
      );
    list.replaceChildren(...buttons);
    if (!buttons.length) list.append(uiText('p', 'No matches'));
    index = 0;
    mark();
  };
  q.onkeydown = e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      buttons[index]?.click();
    }
    if (['ArrowUp', 'ArrowDown'].includes(e.key) && buttons.length) {
      e.preventDefault();
      index = (index + (e.key === 'ArrowUp' ? -1 : 1) + buttons.length) % buttons.length;
      mark();
    }
  };
  q.value = '';
  $('commands').showModal();
  q.oninput();
  q.focus();
}
let noticeTimer,
  peekTimer,
  peekClose,
  panFrame = 0,
  panEvent,
  panMove;
function dismissNotice() {
  clearTimeout(noticeTimer);
  $('notice').hidden = true;
}
function notifyChange(text, actions = [['Undo', undoAction]], ms = 4800) {
  dismissNotice();
  const box = $('notice');
  box.replaceChildren(uiText('span', text + '  '));
  for (const [name, fn] of actions)
    box.append(
      uiAction(name, () => {
        dismissNotice();
        fn();
      })
    );
  box.hidden = false;
  noticeTimer = setTimeout(dismissNotice, ms);
  noticeTimer?.unref?.();
}
function choices(e) {
  const a = nodes.find(n => n.id === e.from)?.type,
    b = nodes.find(n => n.id === e.to)?.type;
  const best =
    {
      Premise: 'Supports',
      Counterargument: 'Contradicts',
      Condition: 'Qualifies',
      Mechanism: 'Explains',
      Resolution: 'Resolves',
      Evidence: 'Supports',
      Question: 'Relates to',
      Gap: 'Leads to'
    }[a] || (b === 'Conclusion' ? 'Leads to' : b === 'Counterargument' ? 'Contradicts' : 'Supports');
  return [...new Set([best, 'Supports', 'Qualifies', 'Contradicts', 'Explains'])].slice(0, 3);
}
function suggest(e) {
  const types = choices(e);
  if (!types.includes(e.type)) types.splice(2, 1, e.type);
  notifyChange(
    'Link',
    types
      .map(t => [
        (e.type === t ? '✓ ' : '') + t,
        () => {
          if (edges.includes(e) && e.type !== t) changeEdge(e, () => (e.type = t));
        }
      ])
      .concat([['More…', () => openEdge(e)]]),
    7000
  );
}
window.addEventListener('blur', () => {
  stopScroll();
  hidePeek();
  cancelSample();
});
function hidePeek() {
  clearTimeout(peekTimer);
  clearTimeout(peekClose);
  $('peek').hidden = true;
}
function hoverNote(el, n) {
  el.onpointerenter = e => {
    if (!drag && !gesture && !connecting && !handMode) arrangePorts(el, n);
    hidePeek();
    if (e.pointerType === 'touch' || view.z >= 0.75) return;
    peekTimer = setTimeout(() => {
      if (drag || gesture || handMode || connecting || editing || panStop || view.z >= 0.75 || $(n.id) !== el) return;
      const b = el.getBoundingClientRect(),
        p = $('peek');
      p.style.setProperty('--tone', TYPES[n.type]);
      p.replaceChildren(uiText('strong', n.type), document.createTextNode(n.text || 'Blank note'));
      p.hidden = false;
      p.style.left =
        Math.max(
          5,
          Math.min(
            innerWidth - p.offsetWidth - 5,
            b.right + p.offsetWidth + 10 < innerWidth ? b.right + 6 : b.left - p.offsetWidth - 6
          )
        ) + 'px';
      p.style.top = Math.max(5, Math.min(innerHeight - p.offsetHeight - 5, b.top)) + 'px';
    }, 350);
  };
  el.onpointerleave = () => {
    clearTimeout(peekTimer);
    peekClose = setTimeout(hidePeek, 180);
  };
}
$('peek').onpointerenter = () => clearTimeout(peekClose);
$('peek').onpointerleave = hidePeek;
function newNeighbor(id, side) {
  const n = nodes.find(n => n.id === id);
  if (!n) return;
  const r = geom(n),
    [dx, dy] = vectors[side],
    c = centerOf(r);
  let p = { x: c.x + dx * (r.w / 2 + 182), y: c.y + dy * (r.h / 2 + 117) };
  const boxes = nodes.map(n => padRect(geom(n), 16));
  for (let i = 0; i < boxes.length && boxes.some(b => overlap(b, { x: p.x - 94, y: p.y - 37, w: 188, h: 86 })); i++) {
    p.x += dx * 232;
    p.y += dy * 130;
  }
  linked(id, p, side);
}
function stopScroll() {
  if (panFrame) cancelAnimationFrame(panFrame);
  panFrame = 0;
  panMove = null;
  panEvent = null;
}
function dragScroll(e, move) {
  panEvent = e;
  panMove = move;
  if (panFrame) return;
  function tick() {
    const ev = panEvent;
    if (!ev) return;
    const b = canvas.getBoundingClientRect(),
      speed = (v, min, max) =>
        Math.max(-1, Math.min(1, v < min + 48 ? (min + 48 - v) / 48 : v > max - 48 ? (max - 48 - v) / 48 : 0)) * 10;
    const x = speed(ev.clientX, b.left, b.right),
      y = speed(ev.clientY, b.top, b.bottom);
    if (!x && !y) {
      panFrame = 0;
      return;
    }
    view.x += x;
    view.y += y;
    transform();
    panMove(ev);
    panFrame = requestAnimationFrame(tick);
  }
  panFrame = requestAnimationFrame(tick);
}
function spacingGuide(list, dx, dy, boxes) {
  if (list.length !== 1) return [dx, dy];
  let p = list[0],
    r = { ...geom(p.n), x: p.x + dx, y: p.y + dy },
    shift = [dx, dy];
  for (let i = 0; i < 2; i++) {
    const [u, v, w, h] = i ? ['y', 'x', 'h', 'w'] : ['x', 'y', 'w', 'h'];
    const same = boxes.filter(b => b[v] < r[v] + r[h] && b[v] + b[h] > r[v]).sort((a, b) => a[u] - b[u]);
    const left = same.filter(b => b[u] + b[w] <= r[u]),
      right = same.filter(b => b[u] >= r[u] + r[w]);
    const a = left.at(-1),
      b = right[0],
      c = left.at(-2),
      d = right[1];
    let best = 6 / view.z,
      chosen;
    function test(pos, trio) {
      if (Math.abs(pos - r[u]) < best) {
        best = Math.abs(pos - r[u]);
        chosen = { pos, trio };
      }
    }
    if (a && b && b[u] - a[u] - a[w] > r[w]) test((a[u] + a[w] + b[u] - r[w]) / 2, [a, r, b]);
    if (c && a[u] > c[u] + c[w]) test(a[u] + a[w] + a[u] - c[u] - c[w], [c, a, r]);
    if (d && d[u] > b[u] + b[w]) test(b[u] - r[w] - (d[u] - b[u] - b[w]), [r, b, d]);
    if (!chosen) continue;
    shift[i] += chosen.pos - r[u];
    r[u] = chosen.pos;
    const cross = r[v] + r[h] / 2;
    for (let k = 0; k < 2; k++) {
      const l = chosen.trio[k],
        z = chosen.trio[k + 1],
        from = l[u] + l[w],
        to = z[u],
        mid = (from + to) / 2;
      const path = i ? 'M' + cross + ' ' + from + 'V' + to : 'M' + from + ' ' + cross + 'H' + to;
      const txt = svgEl('text', {
        x: i ? cross + 6 / view.z : mid,
        y: i ? mid : cross - 5 / view.z,
        'text-anchor': i ? 'start' : 'middle',
        fill: '#ac55be',
        'font-size': 11 / view.z
      });
      txt.textContent = Math.round(to - from);
      $('guides').append(svgEl('path', { d: path, stroke: '#ac55be', 'stroke-width': 2 / view.z }), txt);
    }
  }
  return shift;
}
let previewSerial = 0,
  previewTimer,
  prepared = null;
function cancelSample() {
  previewSerial++;
  clearTimeout(previewTimer);
  $('layoutSample').hidden = true;
}
function sampleLayout(mode, button, scope = null) {
  cancelSample();
  if (!nodes.length || morph) return;
  const ticket = previewSerial;
  previewTimer = setTimeout(async () => {
    const pane = $('layoutSample'),
      b = menu.getBoundingClientRect();
    const room = Math.max(b.left, innerWidth - b.right),
      width = Math.min(540, room - 26),
      height = Math.min(380, innerHeight - 34);
    let small = width < 195;
    pane.style.width = (small ? Math.min(innerWidth - 18, 320) : width) + 'px';
    pane.style.height = (small ? 148 : height) + 'px';
    pane.style.left = (small ? 8 : b.left > innerWidth - b.right ? b.left - width - 10 : b.right + 10) + 'px';
    pane.style.top =
      (small
        ? button.getBoundingClientRect().top > innerHeight / 2
          ? 8
          : innerHeight - 158
        : Math.max(8, Math.min(innerHeight - height - 8, b.top))) + 'px';
    pane.hidden = false;
    pane.replaceChildren(uiText('span', 'Preparing preview…'));
    const plan = await autoLayout(mode, true, scope);
    if (ticket !== previewSerial) return;
    if (!plan) {
      pane.textContent = 'Preview unavailable';
      return;
    }
    prepared = plan;
    const map = new Map(placePinned(plan.items, plan.positions).map(n => [n.id, n]));
    const rects = plan.items.map((r, i) => ({ ...r, ...map.get(r.id), type: nodes.find(n => n.id === r.id).type }));
    pane.replaceChildren(
      graphMini(rects, edges),
      uiText('span', (plan.engineName && !plan.usedCDN ? 'Local fallback' : 'Preview') + ' · ' + button.textContent)
    );
  }, 200);
}
