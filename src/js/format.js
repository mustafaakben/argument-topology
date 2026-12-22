// ---- The text format: one idea per line, indented under what it belongs to. See docs/FORMAT.md ----
// Plain functions with no page code, so tools and agents can use exactly the same rules as the app.
// Each word stands for [the kind of note, how it connects to the line above it].
const WORDS = {
  because: ['Premise', 'Supports'],
  evidence: ['Evidence', 'Supports'],
  but: ['Counterargument', 'Contradicts'],
  however: ['Counterargument', 'Qualifies'],
  reply: ['Resolution', 'Resolves'],
  from: ['Claim', 'Leads to'],
  question: ['Question', 'Relates to'],
  together: ['Premise', 'Joint support'],
  // the name of any note type also works
  conclusion: ['Conclusion', 'Leads to'],
  claim: ['Claim', 'Leads to'],
  premise: ['Premise', 'Supports'],
  counterargument: ['Counterargument', 'Contradicts'],
  resolution: ['Resolution', 'Resolves'],
  mechanism: ['Mechanism', 'Explains'],
  condition: ['Condition', 'Qualifies'],
  hypothesis: ['Hypothesis', 'Leads to'],
  gap: ['Gap', 'Leads to'],
  note: ['Note', 'Relates to'],
  junction: ['Junction', 'Supports'],
  // and so does the name of any link
  supports: ['Premise', 'Supports'],
  'leads to': ['Claim', 'Leads to'],
  causes: ['Claim', 'Causes'],
  requires: ['Claim', 'Requires'],
  contradicts: ['Counterargument', 'Contradicts'],
  qualifies: ['Condition', 'Qualifies'],
  explains: ['Mechanism', 'Explains'],
  resolves: ['Resolution', 'Resolves'],
  expands: ['Claim', 'Expands'],
  'relates to': ['Note', 'Relates to'],
  'joint support': ['Premise', 'Joint support'],
  'sufficient pathway': ['Premise', 'Sufficient pathway'],
  'subordinate support': ['Premise', 'Subordinate support']
};
const NOTE_WORDS = Object.fromEntries(Object.values(WORDS).map(([type]) => [type.toLowerCase(), type]));
const AGAIN = / \(see above\)$/i;

// Splits one line into its word, its note type and its text.
function readLine(raw) {
  let line = raw.trim().replace(/^([-*•–]|\d+[.)])\s+/, ''),
    kind = null,
    named = null,
    written = '';
  const m = line.match(/^([a-z]+(?: [a-z]+)?)\s*(?:\(([a-z]+)\)\s*)?:\s*(.*)$/i) || line.match(/^(because)()\s+(.*)$/i);
  // Only known words count, so ordinary sentences with a colon stay intact.
  if (m && Object.hasOwn(WORDS, m[1].toLowerCase()) && (!m[2] || Object.hasOwn(NOTE_WORDS, m[2].toLowerCase()))) {
    kind = WORDS[m[1].toLowerCase()];
    named = m[2] ? NOTE_WORDS[m[2].toLowerCase()] : null;
    written = m[1];
    line = m[3].trim();
  }
  // A capitalised word means the text is already as its writer wants it.
  if (line && !/^[A-Z]/.test(written)) line = line[0].toUpperCase() + line.slice(1);
  return { depth: raw.match(/^ */)[0].length, kind, named, line };
}
// Agents often wrap a map in ``` lines; those are not ideas.
const FENCE = /^\s*```/;
// Does this look like an argument written as text, rather than ordinary writing?
function isOutline(text) {
  const lines = text.split(/\r?\n/).filter(l => l.trim() && !FENCE.test(l));
  return lines.length > 1 && lines.some(l => /:/.test(l) && readLine(l).kind);
}
function readText(text) {
  const nodes = [],
    edges = [],
    stack = [],
    lines = text
      .replace(/\t/g, '    ')
      .split(/\r?\n/)
      .filter(l => !FENCE.test(l));
  let title = '';
  const first = lines.findIndex(l => l.trim());
  if (/^# \S/.test(lines[first])) title = lines.splice(first, 1)[0].slice(2).trim();
  const read = lines.filter(l => l.trim()).map(readLine);
  const known = new Set(read.map(r => r.line.toLowerCase())),
    byText = new Map(),
    waiting = [];
  for (const r of read) {
    while (stack.length && stack.at(-1).depth >= r.depth) stack.pop();
    const parent = stack.at(-1),
      again = AGAIN.test(r.line) && r.line.replace(AGAIN, '').toLowerCase();
    // One shared holder per line lets "(see above)" stand for a note that may even come later.
    const spot = { depth: r.depth, id: null };
    if (again && known.has(again)) waiting.push([spot, again]);
    else {
      spot.id = 't' + (nodes.length + 1);
      nodes.push({ id: spot.id, type: r.named || r.kind?.[0] || (parent ? 'Premise' : 'Claim'), text: r.line });
      if (!byText.has(r.line.toLowerCase())) byText.set(r.line.toLowerCase(), spot.id);
    }
    stack.push(spot);
    if (parent) edges.push({ from: spot, to: parent, type: r.kind?.[1] || 'Supports' });
  }
  for (const [spot, again] of waiting) spot.id = byText.get(again);
  return {
    title: title || ((nodes.find(n => n.type === 'Conclusion') || nodes[0])?.text || 'Untitled argument').slice(0, 60),
    nodes,
    edges: edges
      .map(e => ({ from: e.from.id, to: e.to.id, type: e.type, label: '' }))
      .filter(e => e.from !== e.to)
      .map((e, i) => ({ id: 'l' + (i + 1), ...e }))
  };
}

// The friendliest word for each link; anything else is written as the link's own name.
function wordFor(note, link) {
  if (link === 'Supports') return note.type === 'Evidence' ? 'Evidence' : 'Because';
  if (link === 'Relates to' && note.type === 'Question') return 'Question';
  return (
    { Contradicts: 'But', Qualifies: 'However', Resolves: 'Reply', 'Leads to': 'From', 'Joint support': 'Together' }[link] || link
  );
}

// Every line of the text: {depth, word, type (only when the word does not already say it), text}
function textLines(nodes, edges) {
  const lines = [],
    seen = new Set(),
    byId = new Map(nodes.map(n => [n.id, n]));
  const visit = (id, depth, link) => {
    const n = byId.get(id),
      again = seen.has(id),
      word = link ? wordFor(n, link) : n.type,
      text = (n.text || (n.answer ? '________' : '…')).replace(/\s*\n\s*/g, ' ');
    lines.push({
      depth,
      word,
      type: WORDS[word.toLowerCase()][0] === n.type ? '' : n.type,
      text: text + (again ? ' (see above)' : '')
    });
    if (again) return;
    seen.add(id);
    for (const e of edges.filter(e => e.to === id).sort((a, b) => byId.get(a.from).y - byId.get(b.from).y))
      visit(e.from, depth + 1, e.type);
  };
  const roots = [...nodes].sort((a, b) => (b.type === 'Conclusion') - (a.type === 'Conclusion') || b.x - a.x);
  for (const n of roots) if (!seen.has(n.id) && !edges.some(e => e.from === n.id)) visit(n.id, 0);
  for (const n of roots) if (!seen.has(n.id)) visit(n.id, 0);
  return lines;
}
function writeText({ title, nodes, edges }) {
  const lines = textLines(nodes, edges).map(
    l => '  '.repeat(l.depth) + l.word + (l.type ? ' (' + l.type.toLowerCase() + ')' : '') + ': ' + l.text
  );
  if (title && title !== 'Untitled argument') lines.unshift('# ' + title, '');
  return lines.join('\n');
}
