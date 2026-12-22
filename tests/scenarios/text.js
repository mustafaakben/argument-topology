module.exports =
  ({ open, ok, fs, tmp, root }) =>
  async () => {
    const { b, pg, errs, shot, wait } = await open();
    const rt = await pg.evaluate(() => {
      const d = valid(parseText(SAMPLE));
      loadMap(d);
      const t = outlineText(),
        e = valid(parseText(t));
      const sig = x =>
        x.nodes
          .map(n => n.type + n.text)
          .sort()
          .join('|') +
        x.edges
          .map(e => e.type)
          .sort()
          .join();
      return {
        same: sig(d) === sig(e),
        n: d.nodes.length,
        types: d.nodes.map(n => n.type).join(),
        over: nodes.map(geom).some((a, i, g) => g.some((c, j) => j > i && overlap(a, c))),
        t
      };
    });
    ok(
      'text to map to text round trip',
      rt.same && rt.n === 5 && !rt.over && rt.types === 'Conclusion,Premise,Evidence,Counterargument,Resolution',
      rt
    );
    await wait(200);
    await shot('frombtext');
    const odd = await pg.evaluate(() => [
      parseText('- But for this, all is well\n\t* second')
        .nodes.map(n => n.text + n.type)
        .join('|'),
      parseText('').nodes.length,
      parseText('constructor: hi').nodes[0].text
    ]);
    ok(
      'odd text is safe',
      odd[0] === 'But for this, all is wellClaim|SecondPremise' && odd[1] === 0 && odd[2] === 'Constructor: hi',
      odd
    );
    const loop = await pg.evaluate(() => {
      edges.push({ id: 'x1', from: nodes[0].id, to: nodes[1].id, type: 'Supports', label: '' });
      return outlineLines().length;
    });
    ok('outline survives a circle', loop === 6, loop);
    const all = await pg.evaluate(() => {
      const sig = m => {
        const t = new Map(m.nodes.map(n => [n.id, n.type + n.text]));
        return [[...t.values()].sort(), m.edges.map(e => t.get(e.from) + e.type + t.get(e.to)).sort()].join('~');
      };
      return T.map(t => {
        const { nodes: ns, edges: es } = templateOf(t),
          m = valid({
            nodes: ns.map((n, i) => ({ ...n, id: n.slot, text: 'Idea ' + i })),
            edges: es.map((e, i) => ({ ...e, id: 'k' + i }))
          });
        return sig(m) === sig(valid(parseText(writeText(m)))) ? '' : t[0];
      }).filter(Boolean);
    });
    ok('all 20 templates survive as text', !all.length, all);
    await pg.evaluate(() => {
      loadMap(
        valid(
          parseText(
            '# Later school start\n\nConclusion: School should start later\n  because: Grades rise\n    evidence: Rested students concentrate better\n  because: Health improves\n    evidence: Rested students concentrate better (see above)\n  but: Parents start work early\n    reply: Open the building early'
          )
        )
      );
    });
    await wait(300);
    await shot('shared-idea');
    ok(
      'a shared idea lands without overlap',
      await pg.evaluate(
        () =>
          nodes.length === 6 && edges.length === 6 && !nodes.map(geom).some((a, i, g) => g.some((c, j) => j > i && overlap(a, c)))
      )
    );
    await pg.evaluate(() => openText());
    await wait(250);
    await shot('text');
    await pg.evaluate(() => $('textDialog').close());
    await pg.evaluate(() => {
      nodes = [];
      edges = [];
      groups = [];
      render();
    });
    await wait(100);
    await shot('empty');
    await pg.click('#startClaim');
    await wait(100);
    await pg.keyboard.type('Hello');
    await pg.evaluate(() => finishEdit());
    ok('blank canvas starts a claim', await pg.evaluate(() => nodes.length === 1 && nodes[0].text === 'Hello'));
    await pg.click('#layout');
    await wait(100);
    await shot('tidymenu');
    await pg.keyboard.press('Escape');
    ok('text: no errors', !errs.length, errs);
    await b.close();
  };
