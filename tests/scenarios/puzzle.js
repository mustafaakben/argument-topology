module.exports =
  ({ open, ok, fs, tmp, root }) =>
  async () => {
    const { b, pg, errs, shot, wait } = await open();
    await pg.evaluate(() => {
      askPuzzle();
    });
    await wait(120);
    await pg.click('#askOk');
    await wait(200);
    await shot('pz0');
    let s = await pg.evaluate(() => ({
      e: edges.length,
      p: puzzle.links.length,
      over: nodes.map(geom).some((a, i, g) => g.some((c, j) => j > i && overlap(a, c))),
      bar: !$('puzzleBar').hidden
    }));
    ok('puzzle removes links and shuffles without overlap', s.e === 0 && s.p === 3 && !s.over && s.bar, s);
    await pg.evaluate(() => {
      const [a, c, d] = puzzle.links;
      edges.push(
        { id: 'p1', from: a.from, to: a.to, type: 'Leads to', label: '' },
        { id: 'p2', from: c.to, to: c.from, type: 'Contradicts', label: '' },
        { id: 'p3', from: a.from, to: d.to, type: 'Supports', label: '' }
      );
      render();
      after();
    });
    await pg.click('#pzCheck');
    await wait(100);
    await shot('pz1');
    s = await pg.evaluate(() => [$('pzText').textContent, document.querySelectorAll('.pzMark').length]);
    ok(
      'check gives kind feedback',
      /^1 of 3 found · one arrow points the wrong way · one link is not in the original/.test(s[0]) && s[1] === 3,
      s
    );
    const html = await pg.evaluate(() => buildShare('edit', true)),
      f = tmp + '/pz.html';
    fs.writeFileSync(f, html);
    await pg.reload();
    await wait(300);
    ok('puzzle survives reload', await pg.evaluate(() => puzzle?.links.length === 3 && edges.length === 3));
    await pg.evaluate(() => {
      edges = puzzle.links.map((l, i) => ({ id: 'q' + i, ...l }));
      render();
      after();
    });
    await pg.click('#pzCheck');
    ok(
      'solved is recognised',
      await pg.evaluate(() => /^Solved in 2 checks/.test($('pzText').textContent)),
      await pg.evaluate(() => $('pzText').textContent)
    );
    await pg.click('#pzCheck');
    ok(
      'tidy up restores the original',
      await pg.evaluate(() => !puzzle && edges.length === 3 && $('puzzleBar').hidden && nodes[0].x === 0)
    );
    const c = await b.createBrowserContext(),
      q = await c.newPage();
    await q.goto('file:///' + f);
    await wait(400);
    ok('shared page opens as a puzzle', await q.evaluate(() => puzzle?.links.length === 3 && !$('puzzleBar').hidden));
    await q.click('#pzShow');
    await wait(100);
    await q.click('#askOk');
    await wait(150);
    ok('show answer rebuilds it', await q.evaluate(() => !puzzle && edges.length === 3));
    await pg.evaluate(() => {
      const n = nodes.length;
      makePuzzle(insert(templateOf(T[5])));
      window.kept = n;
    });
    ok(
      'puzzle beside other work leaves it alone',
      await pg.evaluate(
        () =>
          nodes.length === window.kept + 7 &&
          edges.length === 3 &&
          !nodes.map(geom).some((a, i, g) => g.some((c, j) => j > i && overlap(a, c)))
      )
    );
    await pg.evaluate(() => startPresent());
    await pg.keyboard.press('Escape');
    ok('puzzle: no errors', !errs.length, errs);
    await b.close();
  };
