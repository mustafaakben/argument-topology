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
    await pg.evaluate(() => openGallery());
    await run('templates');
    await pg.evaluate(() => {
      galQuiz = [];
      drawGallery();
    });
    await run('help me choose');
    await pg.evaluate(() => {
      $('gallery').close();
      openMine();
    });
    await run('save template');
    await pg.evaluate(() => {
      $('mineDialog').close();
      const k = snapshot();
      window.keep = k;
      startWriter(insert(T[0]));
    });
    await run('guided writing');
    await pg.evaluate(() => {
      endWriter();
      restore(window.keep);
      makePuzzle(nodes.map(n => n.id));
      edges.push({ id: 'zz', from: nodes[0].id, to: nodes[1].id, type: 'Supports', label: '' });
      render();
      checkPuzzle();
    });
    await run('puzzle');
    await pg.evaluate(() => solvePuzzle());
    await pg.evaluate(() => {
      prefs.dark = true;
      savePrefs();
    });
    await run('dark');
    await pg.evaluate(() => startPresent());
    await wait(500);
    await run('present dark');
    await b.close();
  };
