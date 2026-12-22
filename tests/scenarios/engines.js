module.exports =
  ({ open, ok, fs, tmp, root }) =>
  async () => {
    const { b, pg, errs, wait } = await open();
    await pg.evaluate(() => insert(T[19]));
    const r = await pg.evaluate(async () => {
      const o = {};
      for (const m of ['LR', 'spring', 'elk:layered:RIGHT', 'gv:dot:LR', 'radial']) {
        const p = await autoLayout(m, true);
        o[m] = p?.usedCDN;
      }
      return o;
    });
    ok('online layout engines pass integrity', r.LR && r.spring && r['elk:layered:RIGHT'] && r['gv:dot:LR'], [r, errs]);
    await b.close();
  };
