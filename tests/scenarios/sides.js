module.exports =
  ({ open, ok, fs, tmp, root }) =>
  async () => {
    const { b, pg, errs, shot, wait } = await open();
    const tidy = async m => {
      await pg.evaluate(m => autoLayout(m), m);
      await pg.waitForFunction(() => !morph && !$('layout').disabled, { timeout: 8000 });
      await wait(120);
    };
    const spots = () => pg.evaluate(() => nodes.map(n => n.x + ',' + n.y).join()),
      was = await spots();
    await tidy('sides');
    const moved = await spots();
    await pg.evaluate(() => undoAction());
    ok(
      'two sides moves notes and undo restores them',
      moved !== was && (await spots()) === was && (await pg.evaluate(() => !document.querySelector('.sideHead')))
    );
    await tidy('sides');
    let s = await pg.evaluate(() => {
      const x = t => nodes.find(n => n.type === t).x;
      return [
        x('Premise') < x('Claim'),
        x('Claim') < x('Counterargument'),
        Math.abs(centerOf(geom(nodes[2])).x - centerOf(geom(nodes[3])).x) < 2,
        document.querySelector('.against em')?.textContent,
        document.querySelectorAll('.s-open').length
      ];
    });
    ok('support left, objection right, point in middle', s[0] && s[1] && s[2] && s[3] === '1 unanswered' && s[4] === 1, s);
    await shot('sides1');
    await pg.evaluate(() => {
      const c = nodes.find(n => n.type === 'Counterargument');
      addFor(c.id, 'Resolution', 'Resolves');
      finishEdit();
      nodes.at(-1).text = 'Ask for one explained change';
      addFor(nodes[2].id, 'Premise', 'Supports');
      finishEdit();
      nodes.at(-1).text = 'It costs teachers no extra time';
      addFor(nodes[0].id, 'Evidence', 'Supports');
      finishEdit();
      nodes.at(-1).text = 'Pilot in two sections';
      addFor(nodes[0].id, 'Counterargument', 'Contradicts');
      finishEdit();
      nodes.at(-1).text = 'It sometimes flags good sentences';
      select(null);
      render();
      after();
    });
    await tidy('sides');
    await wait(200);
    await shot('sides2');
    s = await pg.evaluate(() => ({
      over: nodes.map(geom).some((a, i, g) => g.some((c, j) => j > i && overlap(a, c))),
      open: document.querySelectorAll('.s-open').length,
      head: document.querySelector('.sideHead.against span').textContent,
      seg: edges.some(e => e.start || e.end)
    }));
    ok('reply clears its flag, no overlaps, clean arrows', !s.over && s.open === 1 && s.head === '2' && !s.seg, s);
    await tidy('LR');
    ok('another layout removes headings', await pg.evaluate(() => !document.querySelector('.sideHead')));
    await pg.evaluate(() => {
      nodes = nodes.filter(n => ['Premise', 'Claim', 'Conclusion'].includes(n.type)).slice(0, 3);
      const k = new Set(nodes.map(n => n.id));
      edges = edges.filter(e => k.has(e.from) && k.has(e.to));
      render();
    });
    await tidy('sides');
    await shot('sides3');
    ok(
      'Add one is on screen',
      await pg.evaluate(() => document.querySelector('.sideHead button').getBoundingClientRect().right <= innerWidth)
    );
    await pg.click('.sideHead button');
    await wait(100);
    ok('one-sided map invites an objection', await pg.evaluate(() => nodes.at(-1).type === 'Counterargument'));
    await pg.evaluate(() => finishEdit());
    s = await pg.evaluate(() =>
      T.map((t, i) => {
        nodes = [];
        edges = [];
        sideView = null;
        insert(t);
        const items = nodes.map(n => ({ id: n.id, ...geom(n) })),
          p = sidePositions(items, edges),
          r = p.map(q => ({ ...items.find(n => n.id === q.id), ...q }));
        return p.length === nodes.length && !r.some((a, i) => r.some((c, j) => j > i && overlap(a, c))) ? null : t[0];
      }).filter(Boolean)
    );
    ok('all 20 structures lay out cleanly', !s.length, s);
    await pg.evaluate(() => {
      const f = [...document.querySelectorAll('#layout')][0];
      nodes = [];
      edges = [];
      addStarter();
      $('layout').click();
    });
    await wait(200);
    await shot('tidymenu2');
    ok('sides: no errors', !errs.length, errs);
    await b.close();
  };
