module.exports =
  ({ open, ok, fs, tmp, root }) =>
  async () => {
    const { b, pg, errs, shot, wait } = await open();
    let s = await pg.evaluate(() => {
      const texts = () =>
          nodes
            .filter(n => n.text.trim() && n.type !== 'Junction')
            .map(n => n.text)
            .sort()
            .join('|'),
        start = snapshot(),
        was = texts(),
        bad = [];
      for (const t of allTemplates()) {
        openReshape();
        applyReshape(t);
        if (texts() !== was) bad.push(t.title + ' lost words');
        if (
          nodes.find(n => n.type === 'Conclusion')?.text !==
          'Allow AI feedback, but ask students to explain one suggestion they accepted or rejected.'
        )
          bad.push(t.title + ' conclusion');
        if (nodes.map(geom).some((a, i, g) => g.some((c, j) => j > i && overlap(a, c)))) bad.push(t.title + ' overlap');
        restore(start);
      }
      return bad;
    });
    ok('all 20 reshapes keep every word and the conclusion', !s.length, s);
    s = await pg.evaluate(() => {
      nodes = [];
      edges = [];
      insert({ ...templateOf(T[19]), nodes: templateOf(T[19]).nodes.map(n => ({ ...n, text: 'Idea ' + n.slot })) });
      const was = nodes
          .map(n => n.text)
          .sort()
          .join('|'),
        out = [];
      const start = snapshot();
      for (const t of allTemplates()) {
        openReshape();
        applyReshape(t);
        if (
          nodes
            .filter(n => n.text.startsWith('Idea'))
            .map(n => n.text)
            .sort()
            .join('|') !== was
        )
          out.push(t.title);
        if (nodes.map(geom).some((a, i, g) => g.some((c, j) => j > i && overlap(a, c)))) out.push(t.title + ' overlap');
        restore(start);
      }
      return out;
    });
    ok('a big map keeps all notes in smaller shapes', !s.length, s);
    await pg.reload();
    await wait(300);
    await pg.evaluate(() => {
      nodes = [];
      edges = [];
      addStarter();
      openReshape();
      galPick = 'Counterargument-and-resolution';
      drawGallery();
    });
    await wait(150);
    await shot('reshape');
    const before = await pg.evaluate(() => snapshot());
    await pg.evaluate(() => document.querySelector('.pvActions .primary').click());
    await wait(100);
    await shot('reshaped');
    ok(
      'objection lands in the objection place',
      await pg.evaluate(() => /^C(ounter|hallenge)/.test(nodes.find(n => n.text.startsWith('Students may')).templateSlot))
    );
    await pg.evaluate(() => undoAction());
    ok(
      'one undo restores the old structure',
      (await pg.evaluate(() => {
        const s = JSON.parse(snapshot());
        return s.nodes.map(n => n.id + n.x + n.y + n.type).join() + s.edges.map(e => e.from + e.to).join();
      })) ===
        (await pg.evaluate(b => {
          const s = JSON.parse(b);
          return s.nodes.map(n => n.id + n.x + n.y + n.type).join() + s.edges.map(e => e.from + e.to).join();
        }, before))
    );
    ok('reshape: no errors', !errs.length, errs);
    await b.close();
  };
