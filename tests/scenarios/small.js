module.exports =
  ({ open, ok, fs, tmp, root }) =>
  async () => {
    const { b, pg, errs, shot, wait } = await open({ w: 900, h: 620 });
    await pg.evaluate(() => {
      prefs.dark = true;
      prefs.legend = true;
      savePrefs();
      drawLegend();
    });
    await shot('dark');
    const o = await pg.evaluate(() => $('top').scrollWidth - $('top').clientWidth);
    ok('toolbar fits 900px', o <= 0, o);
    await pg.setViewport({ width: 390, height: 760 });
    await wait(200);
    await shot('phone');
    const o2 = await pg.evaluate(() => $('top').scrollWidth - $('top').clientWidth);
    ok('toolbar fits phone', o2 <= 0, o2);
    await pg.setViewport({ width: 1200, height: 700 });
    await pg.click('#help [data-close]').catch(() => {});
    await pg.evaluate(() => help());
    await wait(100);
    await shot('help');
    ok('small: no errors', !errs.length, errs);
    await b.close();
  };
