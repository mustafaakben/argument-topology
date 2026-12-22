module.exports =
  ({ open, ok, fs, tmp, root }) =>
  async () => {
    const { b, pg, errs, shot, wait } = await open();
    let s = await pg.evaluate(() =>
      Object.entries(STRETCH).flatMap(([name, d]) => {
        const out = [],
          sig = t => {
            const k = templateOf(t);
            return (
              k.nodes
                .map(n => n.type)
                .sort()
                .join() +
              k.edges
                .map(e => e.type + e.label)
                .sort()
                .join()
            );
          };
        if (sig(d[4](d[3])) !== sig(T.find(t => t[0] === name))) out.push(name + ' differs at default');
        for (let k = d[1]; k <= d[2]; k++) {
          nodes = [];
          edges = [];
          insert(d[4](k));
          if (nodes.map(geom).some((a, i, g) => g.some((c, j) => j > i && overlap(a, c)))) out.push(name + k + ' overlap');
          if (nodes.filter(n => n.type === 'Conclusion').length !== 1) out.push(name + k);
        }
        return out;
      })
    );
    ok('every size of every stretchable template is sound', !s.length, s);
    await pg.evaluate(() => {
      nodes = [];
      edges = [];
      render();
      galPick = 'Independent triple support';
      openGallery();
    });
    await wait(150);
    await pg.click('.pvSize button:last-child');
    await pg.click('.pvSize button:last-child');
    await wait(80);
    await shot('size');
    await pg.evaluate(() => document.querySelector('.pvActions .primary').click());
    ok('five reasons added', (await pg.evaluate(() => nodes.length)) === 11);
    s = await pg.evaluate(() => {
      nodes = [];
      edges = [];
      insert(T[0]);
      const a2 = nodes[1],
        before = nodes.length;
      addStep(a2);
      finishEdit();
      const mid = nodes.at(-1),
        okA =
          nodes.length === before + 1 &&
          edges.some(e => e.from === a2.id && e.to === mid.id) &&
          edges.some(e => e.from === mid.id && e.to === nodes[2].id) &&
          !nodes.map(geom).some((a, i, g) => g.some((c, j) => j > i && overlap(a, c)));
      closeStep(mid);
      return [okA, nodes.length === before && edges.some(e => e.from === a2.id && e.to === nodes[2].id) && edges.length === 4];
    });
    ok('add and remove a step on the canvas', s[0] && s[1], s);
    ok('stretch: no errors', !errs.length, errs);
    await b.close();
  };
