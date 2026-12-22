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
    await pg.evaluate(() => {
      toggleReview(false);
      startWhatIf(nodes[0].id);
    });
    await run('what if');
    await pg.evaluate(() => endWhatIf());
    await pg.evaluate(() => toggleReading(true));
    await run('reading paste');
    await pg.evaluate(() => {
      reading = SAMPLE_READING;
      nodes[0].quote = 'Schools should start later';
      $('reading').replaceChildren();
      drawReading();
    });
    await run('reading');
    await pg.evaluate(() => toggleReading(false));
    await pg.evaluate(() => {
      const d = valid(JSON.parse(JSON.stringify(data())));
      d.nodes[0].text = 'Something else entirely';
      d.nodes[1].text += ' Really.';
      startCompare(d, 'Other');
    });
    await run('compare');
    await pg.evaluate(() => endCompare());
    await pg.evaluate(() => autoLayout('sides'));
    await wait(700);
    await run('two sides');
    await b.close();
  };
