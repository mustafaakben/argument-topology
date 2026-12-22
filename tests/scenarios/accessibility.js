module.exports =
  ({ open, ok, fs }) =>
  async () => {
    const { b, pg, wait } = await open();
    await pg.evaluate(fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8'));
    const run = async name => {
      await wait(350);
      const found = await pg.evaluate(() =>
        axe.run(document, { resultTypes: ['violations'] }).then(r =>
          r.violations.map(
            v =>
              v.id +
              ': ' +
              v.nodes
                .slice(0, 3)
                .map(n => n.target.join(' '))
                .join(' | ')
          )
        )
      );
      ok('accessible: ' + name, !found.length, found);
    };
    await run('main');
    await pg.evaluate(() => select(nodes[2].id));
    await run('selected');
    await pg.keyboard.press('k');
    await run('check');
    await pg.click('#file');
    await run('menu');
    await pg.keyboard.press('Escape');
    for (const d of ['help', 'gallery', 'shareDialog', 'findDialog', 'versionDialog', 'textDialog', 'shareDialog']) {
      if (await pg.evaluate(d => !!document.getElementById(d) && (document.getElementById(d).showModal(), true), d)) {
        await run(d);
        await pg.evaluate(d => document.getElementById(d).close(), d);
      }
    }

    await b.close();
  };
