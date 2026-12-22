module.exports =
  ({ open, ok, fs, tmp, root }) =>
  async () => {
    const { b, pg, errs, shot, wait } = await open();
    ok('small maps show no depth control', await pg.evaluate(() => $('depth').hidden));
    await pg.evaluate(() => {
      const p = nodes[0].id,
        c = nodes[1].id;
      linked(p, null, 'top');
      finishEdit();
      nodes.at(-1).text = 'A pilot study';
      linked(c, null, 'left');
      finishEdit();
      nodes.at(-1).text = 'Discuss one change';
      nodes.at(-1).type = 'Resolution';
      edges.at(-1).type = 'Resolves';
      select(null);
      render();
      after();
      autoLayout('LR');
    });
    await wait(1500);
    const snap = await pg.evaluate(() => snapshot());
    await shot('d2');
    const vis = () =>
      pg.evaluate(() =>
        nodes
          .filter(n => !folded.has(n.id))
          .map(n => n.type)
          .join()
      );
    await pg.keyboard.press('1');
    await wait(400);
    await shot('d0');
    let s = await vis();
    ok('gist: conclusion and claim', s === 'Claim,Conclusion', s);
    await pg.keyboard.down('Control');
    await pg.keyboard.press('a');
    await pg.keyboard.up('Control');
    ok('select all skips folded notes', (await pg.evaluate(() => selection.size)) === 2);
    await pg.evaluate(() => select(null));
    await pg.click('.foldCount');
    await wait(400);
    s = await vis();
    ok('+n unfolds one branch', s === 'Premise,Counterargument,Claim,Conclusion', s);
    await pg.click('[data-depth="1"]');
    await wait(400);
    await shot('d1');
    s = await vis();
    ok('reasons level', s === 'Premise,Counterargument,Claim,Conclusion', s);
    ok(
      'hidden arrows are hidden',
      await pg.evaluate(() =>
        edges.every(
          e => (paths.get(e.id).ink.getAttribute('visibility') === 'hidden') === (folded.has(e.from) || folded.has(e.to))
        )
      )
    );
    ok('depth never changes the map', (await pg.evaluate(() => snapshot())) === snap);
    await pg.evaluate(() => exportSVG());
    ok('export is always the whole map', await pg.evaluate(() => depth === 2 && !folded.size));
    await pg.keyboard.press('1');
    await pg.keyboard.press('p');
    await wait(100);
    ok('present shows everything', await pg.evaluate(() => pres.order.length === 6 && !document.querySelector('.folded')));
    await pg.keyboard.press('Escape');
    await pg.evaluate(() => {
      nodes = [];
      edges = [];
      insert(T[19]);
      setDepth(0);
    });
    await wait(400);
    await shot('dbig');
    s = await vis();
    ok('big template folds to conclusion', s === 'Conclusion', s);
    ok(
      'circle does not hang',
      (await pg.evaluate(() => {
        nodes = ['a', 'b', 'c', 'd', 'f'].map((id, i) => ({ id, type: 'Note', text: id, x: i * 250, y: 0 }));
        edges = nodes.map((n, i) => ({ id: 'e' + i, from: n.id, to: nodes[(i + 1) % 5].id, type: 'Supports', label: '' }));
        depth = 2;
        render();
        setDepth(0);
        return nodes.length - folded.size;
      })) === 1
    );
    ok('depth: no errors', !errs.length, errs);
    await b.close();
  };
