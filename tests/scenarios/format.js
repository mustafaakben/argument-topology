// The text format, tested without a browser: whatever is written must read back as the same argument.
const vm = require('vm'),
  path = require('path');
module.exports =
  ({ ok, fs, root }) =>
  async () => {
    const { readText, writeText, WORDS } = vm.runInNewContext(
      fs.readFileSync(path.join(root, 'src/js/format.js'), 'utf8') + ';({ readText, writeText, WORDS })'
    );
    // Compare by words and links, because note ids are given out again on reading.
    const same = (a, b) => {
      const sig = m => {
        const t = new Map(m.nodes.map(n => [n.id, n.type + '|' + n.text]));
        return JSON.stringify([[...t.values()].sort(), m.edges.map(e => [t.get(e.from), e.type, t.get(e.to)].join('>')).sort()]);
      };
      return sig(a) === sig(b);
    };
    const types = [...new Set(Object.values(WORDS).map(w => w[0]))],
      links = [...new Set(Object.values(WORDS).map(w => w[1]))];
    ok('all 13 note types and 13 links have a word', types.length === 13 && links.length === 13, [types.length, links.length]);
    const lost = [];
    for (const type of types)
      for (const link of links) {
        const map = {
          title: 'T',
          nodes: [
            { id: 'a', type: 'Conclusion', text: 'end', x: 0, y: 0 },
            { id: 'b', type, text: 'iPhone: a start', x: 0, y: 0 }
          ],
          edges: [{ from: 'b', to: 'a', type: link }]
        };
        if (!same(map, readText(writeText(map)))) lost.push(type + ' ' + link);
      }
    ok('every note type with every link survives', !lost.length, lost);

    const shared = readText(
      'Conclusion: Start later\n  because: Grades rise\n    evidence: Sleep matters\n  because: Health improves\n    because: sleep matters (see above)'
    );
    ok(
      'one idea can support two others',
      shared.nodes.length === 4 &&
        shared.edges.filter(e => shared.nodes.find(n => n.id === e.from).text === 'Sleep matters').length === 2,
      shared
    );
    ok('a shared idea survives', same(shared, readText(writeText(shared))), writeText(shared));
    const early = readText('Conclusion: A\n  because: B (see above)\n    evidence: C\n  because: B');
    ok(
      'see above works in either order, and can have its own lines',
      early.nodes.length === 3 &&
        early.edges.some(
          e => early.nodes.find(n => n.id === e.from).text === 'C' && early.nodes.find(n => n.id === e.to).text === 'B'
        ),
      early
    );
    const stray = readText('Claim: A\n  because: Something new (see above)');
    ok('an unmatched see above keeps its words', stray.nodes[1].text === 'Something new (see above)');
    ok('an idea cannot support itself', readText('Claim: A\n  because: A (see above)').edges.length === 0);
    const circle = {
      title: '',
      nodes: ['x', 'y'].map(id => ({ id, type: 'Claim', text: id, x: 0, y: 0 })),
      edges: [
        { from: 'x', to: 'y', type: 'Supports' },
        { from: 'y', to: 'x', type: 'Causes' }
      ]
    };
    ok('a circle survives', same(circle, readText(writeText(circle))), writeText(circle));
    ok('title line', readText('# My title\n\nClaim: A').title === 'My title' && readText('Claim: A').title === 'A');
    const plain = readText('Schools: what now?\n  see https://example.org\n  but (maybe): this is text\n  because it is late');
    ok(
      'ordinary sentences stay intact',
      plain.nodes.map(n => n.text).join('|') ===
        'Schools: what now?|See https://example.org|But (maybe): this is text|It is late',
      plain.nodes
    );
    const guide = fs.readFileSync(path.join(root, 'docs/FORMAT.md'), 'utf8'),
      missing = Object.keys(WORDS).filter(w => !guide.includes('`' + w + '`'));
    ok('the guide covers every word', !missing.length, missing);
    const shown = readText(guide.split('```')[1]);
    ok(
      'the guide example reads as described',
      shown.title === 'Later school start' && shown.nodes.length === 6 && shown.edges.length === 6,
      shown
    );
    const front = fs.readFileSync(path.join(root, 'README.md'), 'utf8').split('```')[1].trim(),
      file = fs.readFileSync(path.join(root, 'examples/on-silencing-opinion.txt'), 'utf8');
    ok(
      'the README argument is valid and matches its file',
      readText(front).nodes.length === 8 && file.trim().endsWith(front) && same(readText(front), readText(file)),
      front
    );
  };
