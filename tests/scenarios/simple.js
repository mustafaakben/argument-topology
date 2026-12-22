// The first screen stays simple, and nothing that moved to the menu is lost.
module.exports =
  ({ open, ok }) =>
  async () => {
    const { b, pg, errs, shot, wait } = await open();
    await shot('simple-first');
    const shown = () =>
      pg.evaluate(() =>
        [...document.querySelectorAll('#top .topaction')].filter(x => x.offsetWidth).map(x => x.textContent.trim())
      );
    let s = await shown();
    ok('only the main tools are in view', s.join() === 'Note,Templates,Check,File,Present', s);
    const choose = async label => {
      await pg.click('#more');
      await wait(80);
      await pg.evaluate(l => [...menu.querySelectorAll('button')].find(x => x.textContent.startsWith(l)).click(), label);
      await wait(150);
    };
    await pg.click('#more');
    await wait(80);
    await shot('simple-more');
    await pg.keyboard.press('Escape');
    await choose('Connect notes');
    s = await shown();
    ok('Connect starts from the menu, and its button appears', (await pg.evaluate(() => connecting)) && s.includes('Connect'), s);
    await pg.click('#connect');
    ok('the same button stops connecting', await pg.evaluate(() => !connecting && !$('connect').offsetWidth));
    await choose('What if');
    await shot('simple-whatif');
    ok('What if starts from the menu', await pg.evaluate(() => !!whatIf && $('whatif').offsetWidth > 0));
    await pg.click('#whatif');
    ok('the same button leaves it', await pg.evaluate(() => !whatIf && !$('whatif').offsetWidth));
    await choose('Tidy the map');
    ok(
      'Tidy opens its menu on screen',
      await pg.evaluate(() => {
        const r = menu.getBoundingClientRect();
        return !menu.hidden && r.left >= 0 && r.right <= innerWidth && /Two sides/.test(menu.textContent);
      })
    );
    await pg.keyboard.press('Escape');

    const covered = () =>
      pg.evaluate(() => {
        const bars = ['guide', 'bottom', 'top']
            .map(id => $(id))
            .filter(x => x.offsetWidth)
            .map(x => x.getBoundingClientRect()),
          hit = (a, c) => a.left < c.right && c.left < a.right && a.top < c.bottom && c.top < a.bottom;
        const notes = [...document.querySelectorAll('#notes .note')].map(x => x.getBoundingClientRect());
        return {
          hint: !$('guide').hidden,
          notes: notes.filter(n => bars.some(x => hit(n, x))).length,
          bars: bars.length === 3 && hit(bars[0], bars[1])
        };
      });
    const text =
      'Conclusion: A\n' +
      Array.from({ length: 7 }, (_, i) => '  because: Reason ' + i + '\n    evidence: Something that shows it').join('\n');
    for (const [w, h] of [
      [1366, 768],
      [1024, 768],
      [820, 1180],
      [390, 760]
    ]) {
      await pg.setViewport({ width: w, height: h });
      await pg.evaluate(t => {
        nodes = [];
        loadMap(valid(parseText(t)));
        showGuide(true);
        fit();
      }, text);
      await wait(350);
      await shot('simple-' + w);
      const c = await covered(),
        wide = await pg.evaluate(() => $('top').scrollWidth - $('top').clientWidth);
      ok('nothing covers a note at ' + w + ' wide', c.hint && !c.notes && !c.bars && wide <= 0, [c, wide]);
    }
    ok('templates are there on a phone', await pg.evaluate(() => $('templates').offsetWidth > 0));
    ok('simple: no errors', !errs.length, errs);
    await b.close();
  };
