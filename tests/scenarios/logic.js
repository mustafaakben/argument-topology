module.exports =
  ({ open, ok, fs, tmp, root }) =>
  async () => {
    const { b, pg, errs, shot } = await open();
    const bad = await pg.evaluate(() =>
      T.flatMap(t => {
        const k = templateOf(t),
          by = new Map(k.nodes.map(n => [n.slot, n])),
          out = [];
        for (const n of k.nodes) {
          const into = k.edges.filter(e => e.to === n.slot),
            from = k.edges.filter(e => e.from === n.slot);
          if (n.type === 'Premise' && into.some(e => e.type !== 'Contradicts')) out.push('middle premise ' + n.slot);
          if (n.type === 'Claim' && !into.some(e => e.type !== 'Contradicts')) out.push('floating claim ' + n.slot);
          if (n.type !== 'Conclusion' && !from.length) out.push('dead end ' + n.slot);
          if (n.type === 'Counterargument' && from.some(e => e.type !== 'Contradicts' && by.get(e.to).type !== 'Counterargument'))
            out.push('objection supports ' + n.slot);
        }
        for (const n of k.nodes.filter(n => n.type === 'Counterargument'))
          if (!k.edges.some(e => e.type === 'Resolves') || !k.edges.some(e => e.type === 'Contradicts'))
            out.push('objection unlinked');
        return out.map(o => t[0] + ': ' + o);
      })
    );
    ok('all 20 templates are logically sound', !bad.length, bad);
    const w = await pg.evaluate(() =>
      T.map(t => {
        nodes = [];
        edges = [];
        insert(t);
        const first = nodes[0].id,
          r = consequences(new Set([first]));
        return r.fallen.size + r.weaker.size > 0 && !nodes.map(geom).some((a, i, g) => g.some((c, j) => j > i && overlap(a, c)))
          ? null
          : t[0];
      }).filter(Boolean)
    );
    ok('knocking out a first reason always matters; no overlaps', !w.length, w);
    await pg.evaluate(() => {
      nodes = [];
      edges = [];
      insert(T[17]);
    });
    await shot('t18');
    await pg.evaluate(() => {
      nodes = [];
      edges = [];
      insert(T[19]);
    });
    await shot('t20');
    ok('logic: no errors', !errs.length, errs);
    await b.close();
  };
