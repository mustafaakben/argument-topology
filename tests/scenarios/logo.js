module.exports =
  ({ open, ok }) =>
  async () => {
    const { b, pg, errs, shot, wait } = await open();
    const icon = await pg.evaluate(async () => {
      const i = new Image();
      i.src = document.querySelector('link[rel=icon]').href;
      await i.decode();
      return i.width > 0;
    });
    ok('the browser-tab icon is a real picture', icon);
    await pg.evaluate(() => {
      nodes = [];
      edges = [];
      groups = [];
      render();
    });
    await wait(150);
    await shot('logo-light');
    const seen = () =>
      pg.evaluate(() =>
        [...document.querySelectorAll('.logo')].every(l => {
          const r = l.getBoundingClientRect();
          return r.width > 20 && r.width < 60 && document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        })
      );
    ok('logo shows in the toolbar and on an empty canvas', await seen());
    await pg.evaluate(() => {
      prefs.dark = true;
      savePrefs();
    });
    await wait(150);
    await shot('logo-dark');
    const shared = await pg.evaluate(() => {
      add({ x: 0, y: 0 }, 'Claim', 'A', false);
      return buildShare('edit', true);
    });
    ok('shared pages keep the logo', shared.includes('rel="icon"') && shared.split('class="logo"').length === 3);
    ok('logo: no errors', !errs.length, errs);
    await b.close();
  };
