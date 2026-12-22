// ---- Puzzle: the links are taken away and the notes shuffled. Students rebuild it, then check. ----
let pzMarks = new Map(),
  pzResult = '';
const pzSame = (a, b) => {
  const side = t => (['oppose', 'limit'].includes(REL_INFO[t]?.[0]) ? 'against' : 'for');
  return side(a) === side(b);
};
function cleanPuzzle(p, ids) {
  if (!p || !Array.isArray(p.links)) return null;
  const links = p.links
    .slice(0, 600)
    .filter(l => l && ids.has(l.from) && ids.has(l.to) && l.from !== l.to && REL.includes(l.type))
    .map(l => ({ from: l.from, to: l.to, type: l.type, label: String(l.label || '').slice(0, 200) }));
  if (!links.length) return null;
  return {
    links,
    spots: (Array.isArray(p.spots) ? p.spots : [])
      .filter(s => Array.isArray(s) && ids.has(s[0]) && Number.isFinite(s[1]) && Number.isFinite(s[2]))
      .map(s => [s[0], s[1], s[2]]),
    tries: Number.isInteger(p.tries) && p.tries > 0 ? p.tries : 0
  };
}
async function askPuzzle() {
  finishEdit();
  const pick = selectedNodes(),
    ids = (pick.length > 2 ? pick : nodes).map(n => n.id),
    set = new Set(ids);
  if (edges.filter(e => set.has(e.from) && set.has(e.to)).length < 2) {
    status('Connect at least three notes first.');
    return;
  }
  if (
    await ask({
      title: 'Turn this into a puzzle?',
      message:
        'The arrows are removed and the notes shuffled, so students can rebuild the argument. Your map is saved as a version first. To give it to students, use Share as a web page afterwards.',
      ok: 'Make the puzzle'
    })
  )
    makePuzzle(ids);
}
function makePuzzle(ids) {
  const set = new Set(ids),
    pool = nodes.filter(n => set.has(n.id)),
    links = edges.filter(e => set.has(e.from) && set.has(e.to));
  if (links.length < 2) return;
  if (cmp) endCompare();
  endWriter();
  setDepth(2, false);
  sideView = null;
  checkpoint('Before the puzzle', 'automatic');
  commit();
  const rest = nodes.filter(n => !set.has(n.id)),
    box = boundsOf(pool.map(geom)),
    x0 = rest.length ? Math.max(...rest.map(n => n.x + (n.w || 188))) + 230 : box.x,
    w = Math.max(...pool.map(n => geom(n).w)) + 140,
    h = Math.max(...pool.map(n => geom(n).h)) + 84,
    cols = Math.ceil(Math.sqrt(pool.length * 1.3)),
    order = pool.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  puzzle = {
    links: links.map(({ from, to, type, label }) => ({ from, to, type, label: label || '' })),
    spots: pool.map(n => [n.id, n.x, n.y]),
    tries: 0
  };
  edges = edges.filter(e => !links.includes(e));
  groups = groups.filter(g => !g.members.some(id => set.has(id)));
  pool.forEach((n, i) => {
    const at = order[i];
    delete n.locked;
    n.x = Math.round(x0 + (at % cols) * w);
    n.y = Math.round(box.y + Math.floor(at / cols) * h);
  });
  pzMarks.clear();
  pzResult = '';
  select(null);
  render();
  fit();
  after();
}
function pzLinks() {
  const have = new Set(nodes.map(n => n.id));
  return puzzle.links.filter(l => have.has(l.from) && have.has(l.to));
}
function pzMine() {
  const inside = new Set(puzzle.spots.map(s => s[0]));
  return edges.filter(e => inside.has(e.from) && inside.has(e.to));
}
function pzVerdict(e) {
  const l = puzzle.links.find(l => l.from === e.from && l.to === e.to);
  if (l) return pzSame(l.type, e.type) ? 'right' : 'kind';
  return puzzle.links.some(l => l.from === e.to && l.to === e.from) ? 'turn' : 'other';
}
function checkPuzzle() {
  if (pzMarks.done) {
    solvePuzzle();
    return;
  }
  pzMarks = new Map();
  const mineNow = pzMine(),
    all = pzLinks(),
    count = { right: 0, kind: 0, turn: 0, other: 0 },
    some = (n, a, b) => (n ? (n === 1 ? a : n + b) : '');
  for (const e of mineNow) {
    const v = pzVerdict(e);
    count[v]++;
    pzMarks.set(e.id, { v, sig: e.from + e.to + e.type });
  }
  puzzle.tries++;
  if (count.right === all.length && count.right === mineNow.length) {
    pzMarks.done = true;
    pzResult = 'Solved' + (puzzle.tries === 1 ? ' on the first check!' : ' in ' + puzzle.tries + ' checks!');
  } else
    pzResult = [
      count.right + ' of ' + all.length + ' found',
      some(count.turn, 'one arrow points the wrong way', ' arrows point the wrong way'),
      some(count.kind, 'one link has a different meaning', ' links have a different meaning'),
      some(
        count.other,
        'one link is not in the original. Could you defend it?',
        ' links are not in the original. Could you defend them?'
      )
    ]
      .filter(Boolean)
      .join(' · ');
  persist();
  highlight();
}
function solvePuzzle() {
  commit();
  const spot = new Map(puzzle.spots.map(s => [s[0], s])),
    gone = new Set(pzMine());
  edges = edges.filter(e => !gone.has(e));
  for (const l of pzLinks()) edges.push({ id: eid(), ...l });
  for (const n of nodes) {
    const s = spot.get(n.id);
    if (s) {
      n.x = s[1];
      n.y = s[2];
    }
  }
  puzzle = null;
  pzMarks = new Map();
  pzResult = '';
  render();
  fit();
  after();
  notifyChange('The original argument');
}
function paintPuzzle() {
  $('puzzleBar').hidden = !puzzle || !!cmp;
  document.querySelectorAll('.pzMark').forEach(x => x.remove());
  if (!puzzle) return;
  const mineNow = pzMine(),
    total = pzLinks().length;
  // Any change to the links makes an old result out of date.
  const fresh = pzMarks.size === mineNow.length && mineNow.every(e => pzMarks.get(e.id)?.sig === e.from + e.to + e.type);
  if (!fresh && pzMarks.done) pzMarks.done = false;
  $('pzText').textContent =
    fresh && pzResult ? pzResult : 'Puzzle: how do these ideas connect? · ' + mineNow.length + ' of ' + total + ' links';
  $('pzCheck').textContent = pzMarks.done ? 'Tidy up' : 'Check';
  $('pzCheck').disabled = !mineNow.length;
  $('pzShow').hidden = !!pzMarks.done;
  for (const e of mineNow) {
    const m = pzMarks.get(e.id),
      p = paths.get(e.id);
    if (!p?.route || !m || m.sig !== e.from + e.to + e.type) continue;
    const at = p.route(0.22),
      ok = m.v === 'right',
      g = svgEl('g', { class: 'pzMark', 'pointer-events': 'none' }),
      t = svgEl('text', {
        x: at.x,
        y: at.y,
        'text-anchor': 'middle',
        'dominant-baseline': 'central',
        'font-size': 13,
        'font-weight': 700,
        style: 'fill:#fff'
      });
    t.textContent = ok ? '✓' : m.v === 'turn' ? '⇄' : '?';
    g.append(svgEl('circle', { cx: at.x, cy: at.y, r: 10, fill: ok ? '#2c8463' : '#94650f' }), t);
    $('edges').append(g);
  }
}
$('pzCheck').onclick = checkPuzzle;
$('pzShow').onclick = async () => {
  if (await ask({ title: 'Show the answer?', message: 'This ends the puzzle. You can undo to go back to it.', ok: 'Show it' }))
    solvePuzzle();
};
