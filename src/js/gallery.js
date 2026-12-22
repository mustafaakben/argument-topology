// ---- Templates: plain names, grouped by what you want to do ----
const TGROUPS = { line: 'Line of reasoning', reasons: 'Several reasons', paths: 'Different paths', complex: 'Bigger arguments' };
const TINFO = {
  'Simple sequential': ['Step by step', 'line', 'Each idea leads to the next'],
  'Extended sequential': ['A longer chain', 'line', 'The reasoning needs more steps to be convincing'],
  'Necessary-condition chain': ['Each step is needed', 'line', 'If one step is missing, the rest cannot happen'],
  'Problem-gap-mechanism-resolution': ['Problem to solution', 'line', 'You explain what is missing, why, and what would help'],
  'Independent double support': ['Two separate reasons', 'reasons', 'If one reason fails, the other still stands'],
  'Independent triple support': ['Three separate reasons', 'reasons', 'Three reasons each make the case on their own'],
  'Convergent support': ['Several reasons, one claim', 'reasons', 'Different reasons first establish one shared point'],
  'Joint support': ['Reasons that need each other', 'reasons', 'Neither reason is enough alone'],
  'Accumulative support': ['Many small reasons', 'reasons', 'Each reason is modest, but together they add up'],
  'Sufficient-pathway structure': ['Any one is enough', 'reasons', 'There are several routes, and one of them will do'],
  Bifurcated: ['One idea, two paths', 'paths', 'One point matters for two different reasons'],
  'Bifurcate-and-merge': ['Split and rejoin', 'paths', 'Two effects of one cause add up to a single point'],
  'Three-branch convergence': ['Three paths to one point', 'paths', 'Three lines of thought meet before the conclusion'],
  'Sequential with branches': ['Build up, then branch', 'paths', 'You set the scene first, then show several effects'],
  'Parallel mechanisms': ['One cause, several ways', 'paths', 'The same cause works in different ways at once'],
  'Multi-stage branch-and-merge': ['Split and rejoin twice', 'paths', 'A long argument divides and comes together two times'],
  'Conditional branch': ['It depends', 'paths', 'Different conditions lead to different conclusions'],
  'Counterargument-and-resolution': ['Answer an objection', 'complex', 'You take a critic seriously and reply'],
  'Nested argument': ['An argument inside an argument', 'complex', 'One key step needs its own support'],
  'Integrated multi-chain': ['The full argument', 'complex', 'You need several reasons, an objection and a reply']
};
let galGroup = 'all',
  galPick = 'Simple sequential',
  galEx = 0;
function allTemplates() {
  return mine.map(mineTemplate).concat(
    Object.keys(TINFO).map(name => {
      const [title, group, when] = TINFO[name];
      return { ...templateOf(stretched(name)), title, group, when };
    })
  );
}
function templateMini(tpl) {
  const X = Math.max(...tpl.nodes.map(n => n.x)),
    Y = Math.max(...tpl.nodes.map(n => n.y)),
    s = svgEl('svg', {
      viewBox: '0 0 ' + (X * 37 + 30) + ' ' + (Y * 20 + 18),
      preserveAspectRatio: 'xMidYMid meet',
      'aria-hidden': true
    }),
    by = new Map(tpl.nodes.map(n => [n.slot, n]));
  for (const e of tpl.edges) {
    const a = by.get(e.from),
      c = by.get(e.to),
      f = familyOf(e);
    s.append(
      svgEl('line', {
        x1: a.x * 37 + 15,
        y1: a.y * 20 + 9,
        x2: c.x * 37 + 15,
        y2: c.y * 20 + 9,
        style: 'stroke:' + f[0],
        'stroke-dasharray': f[1] ? '2 2' : 'none'
      })
    );
  }
  for (const n of tpl.nodes)
    s.append(
      svgEl('rect', {
        x: n.x * 37 + 3,
        y: n.y * 20 + 3,
        width: 24,
        height: 12,
        rx: 2,
        style:
          'fill:color-mix(in srgb,' +
          TYPES[n.type] +
          ' ' +
          (n.type === 'Conclusion' ? 55 : 20) +
          '%,var(--cardFill,#fff));stroke:' +
          TYPES[n.type]
      })
    );
  return s;
}
function templateCard(tpl) {
  const b = uiText('button', '', 'tplCard');
  b.type = 'button';
  b.dataset.name = tpl.name;
  b.title = tpl.name;
  const ex = exampleFor(tpl);
  b.append(templateMini(tpl), uiText('b', tpl.title), uiText('small', ex ? 'Example: ' + ex.title : tpl.when));
  b.setAttribute('aria-pressed', String(galPick === tpl.name));
  b.onclick = () => {
    if (galPick === tpl.name && innerWidth <= 800) {
      pickTemplate(tpl);
      return;
    }
    galPick = tpl.name;
    galEx = 0;
    drawGallery();
    document.querySelector('.tplCard[aria-pressed=true]')?.focus({ preventScroll: true });
  };
  b.ondblclick = () => pickTemplate(tpl);
  return b;
}
function pickTemplate(tpl) {
  if (keepOn()) {
    applyReshape(tpl);
    return [];
  }
  return insert(withExample(tpl));
}
function drawGallery() {
  const tabs = $('galTabs'),
    body = $('galBody'),
    list = allTemplates(),
    old = body.scrollTop;
  tabs.replaceChildren();
  body.replaceChildren();
  const groups = { ...(mine.length ? { mine: 'My templates' } : {}), ...TGROUPS };
  if (galGroup === 'mine' && !mine.length) galGroup = 'all';
  for (const [k, label] of [['all', 'All'], ...Object.entries(groups)]) {
    const b = uiAction(label, () => {
      galGroup = k;
      galQuiz = null;
      drawGallery();
      [...$('galTabs').children].find(x => x.getAttribute('aria-pressed') === 'true')?.focus();
    });
    b.setAttribute('aria-pressed', String(galGroup === k));
    tabs.append(b);
  }
  if (galQuiz) {
    drawQuiz(body);
    drawPacks();
    drawGalView(list);
    return;
  }
  if (galGroup === 'all') {
    const b = uiAction('Not sure which one? Help me choose', () => {
      galQuiz = [];
      drawGallery();
      $('galBody').querySelector('.quizA')?.focus();
    });
    b.className = 'quizStart';
    body.append(b);
  }
  for (const [k, label] of Object.entries(groups)) {
    const items = list.filter(t => t.group === k);
    if (!items.length || (galGroup !== 'all' && galGroup !== k)) continue;
    const sec = document.createElement('section');
    if (galGroup === 'all') sec.append(uiText('h3', label));
    const grid = uiText('div', '', 'tplGrid');
    grid.append(...items.map(templateCard));
    sec.append(grid);
    body.append(sec);
  }
  body.scrollTop = old;
  drawPacks();
  drawKeep();
  drawGalView(list);
}
function openGallery(keep = false, scope = null) {
  finishEdit();
  galQuiz = null;
  reshapeScope = scope;
  wantKeep = keep === true;
  drawGallery();
  if (!$('gallery').open) $('gallery').showModal();
}
