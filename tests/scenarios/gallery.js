module.exports =
  ({ open, ok, fs, tmp, root }) =>
  async () => {
    const { b, pg, errs, shot, wait } = await open();
    await pg.click('#templates');
    await wait(250);
    await shot('gal');
    let s = await pg.evaluate(() => [
      document.querySelectorAll('.tplCard').length,
      new Set(T.map(t => t[0])).size,
      T.every(t => TINFO[t[0]])
    ]);
    ok('all 20 templates shown once with plain names', s[0] === 20 && s[1] === 20 && s[2], s);
    await pg.evaluate(() =>
      [...document.querySelectorAll('#galTabs button')].find(b => b.textContent === 'Several reasons').click()
    );
    ok('group filter', (await pg.evaluate(() => document.querySelectorAll('.tplCard').length)) === 6);
    ok('gallery: no errors', !errs.length, errs);
    await b.close();
  };
