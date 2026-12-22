// ---- Checks a map written as text, then gives a link that opens it. ----
// Run: node check.js my-map.txt
const fs = require('fs');
const APP = 'https://mustafaakben.github.io/argument-topology/';

function checkText(text) {
  const fix = [],
    consider = [],
    lines = text
      .replace(/\t/g, '    ')
      .split(/\r?\n/)
      .map(l => (FENCE.test(l) ? '' : l)),
    first = lines.findIndex(l => l.trim()),
    levels = [],
    seen = new Map();
  const all = new Set(lines.filter(l => l.trim()).map(l => readLine(l).line.toLowerCase()));
  lines.forEach((raw, i) => {
    if (!raw.trim() || (i === first && /^# \S/.test(raw))) return;
    const at = 'Line ' + (i + 1) + ': ',
      { depth, kind, line } = readLine(raw),
      label = !kind && raw.trim().match(/^([a-z]+(?: [a-z]+)?)\s*(\([^)]*\)\s*)?:(?!\/\/)/i);
    if (label) fix.push(at + '"' + label[0] + '" is not a word the app knows, so it would be shown as text.');
    if (!line) fix.push(at + 'there is a word but no idea after it.');
    // Stepping back must land on a level that was used before, or the line joins the wrong idea.
    const deepest = levels.at(-1) ?? 0;
    while (levels.length && levels.at(-1) > depth) levels.pop();
    if (depth < deepest && levels.at(-1) !== depth) fix.push(at + 'the indent does not line up with any line above it.');
    if (levels.at(-1) !== depth) levels.push(depth);
    const key = line.toLowerCase(),
      again = AGAIN.test(line);
    if (again && !all.has(key.replace(AGAIN, ''))) fix.push(at + '"(see above)" does not match the exact words of another line.');
    if (!again && line && seen.has(key))
      fix.push(at + 'same words as line ' + seen.get(key) + '. If it is the same idea, add "(see above)".');
    if (!again) seen.set(key, i + 1);
  });
  const map = readText(text);
  if (!map.nodes.length) return { map, fix: ['There are no ideas in this text.'], consider };
  const short = n => '"' + (n.text.length > 60 ? n.text.slice(0, 57) + '…' : n.text) + '"',
    under = (n, ...types) => map.edges.some(e => e.to === n.id && types.includes(e.type)),
    ends = map.nodes.filter(n => !map.edges.some(e => e.from === n.id));
  if (!map.nodes.some(n => n.type === 'Conclusion')) consider.push('No line is marked as the conclusion.');
  if (ends.length > 1) consider.push('There are ' + ends.length + ' separate arguments: ' + ends.map(short).join(', ') + '.');
  for (const n of map.nodes) {
    if (n.type === 'Premise' && !map.edges.some(e => e.to === n.id))
      consider.push('Nothing supports this reason yet: ' + short(n));
    // A limit the writer grants ("however") may need no answer; an objection does.
    if (map.edges.some(e => e.from === n.id && e.type === 'Contradicts') && !under(n, 'Resolves'))
      consider.push('No direct reply to this objection: ' + short(n));
    if (n.text.length > 160) consider.push('Long for one note; is it more than one idea? ' + short(n));
  }
  return { map, fix, consider };
}

if (typeof require !== 'undefined' && require.main === module) {
  const file = process.argv[2];
  if (!file) {
    console.error('Run: node check.js my-map.txt');
    process.exit(2);
  }
  const text = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''),
    { map, fix, consider } = checkText(text),
    list = (title, items) => items.length && console.log('\n' + title + '\n' + items.map(x => '- ' + x).join('\n'));
  console.log((fix.length ? 'Not ready' : 'Valid') + ': ' + map.nodes.length + ' notes, ' + map.edges.length + ' links.');
  list('Fix:', fix);
  list('Consider (raise the ones that matter; do not invent answers):', consider);
  if (!fix.length) {
    const link = APP + '#map=' + encodeURIComponent(text.trim()).replace(/[()']/g, c => '%' + c.charCodeAt(0).toString(16));
    // Very long links are cut off by some programs; the text file always works.
    console.log(
      '\n' +
        (link.length < 8000
          ? 'Open it:\n' + link
          : 'Too long for a link. In the app, use File > Open file and choose this text file.')
    );
  }
  process.exit(fix.length ? 1 : 0);
}
