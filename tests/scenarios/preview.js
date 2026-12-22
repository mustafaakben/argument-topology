module.exports =
  ({ open, ok, fs, tmp, root }) =>
  async () => {
    const { b, pg, errs, shot, wait } = await open();
    const n0 = await pg.evaluate(() => snapshot());
    await pg.click('#templates');
    await wait(200);
    await pg.click('[data-name="Counterargument-and-resolution"]');
    await wait(150);
    await shot('pv');
    ok(
      'clicking a card only previews',
      (await pg.evaluate(() => snapshot())) === n0 &&
        (await pg.evaluate(() => document.querySelector('#galView h3').textContent)) === 'Answer an objection'
    );
    const s = await pg.evaluate(() => {
      const p = document.querySelector('.pvPic').getBoundingClientRect(),
        d = document.querySelector('#galView').getBoundingClientRect();
      return p.height > 150 && p.bottom <= d.bottom;
    });
    ok('preview fits', s);
    const small = await pg.evaluate(() =>
      allTemplates()
        .map(t => {
          galPick = t.name;
          drawGallery();
          const s = document.querySelector('.pvPic svg'),
            r = s.getBoundingClientRect(),
            v = s.viewBox.baseVal,
            k = Math.min(r.width / v.width, r.height / v.height) * 15;
          return k < 7.6 ? t.title + ' ' + k.toFixed(1) : 0;
        })
        .filter(Boolean)
    );
    const out = await pg.evaluate(() =>
      allTemplates()
        .map(t => {
          galPick = t.name;
          drawGallery();
          const a = document.querySelector('.pvActions').getBoundingClientRect(),
            f = document.querySelector('.galFoot').getBoundingClientRect(),
            g = document.querySelector('#gallery').getBoundingClientRect();
          return a.bottom <= f.top + 1 && f.bottom <= g.bottom ? 0 : t.title;
        })
        .filter(Boolean)
    );
    ok('buttons stay visible for all 20 previews', !out.length, out);
    ok('preview text is readable for all 20', !small.length, small);
    await pg.evaluate(() => {
      galPick = 'Extended sequential';
      drawGallery();
    });
    await shot('pvchain');
    await pg.evaluate(() => {
      galPick = 'Counterargument-and-resolution';
      drawGallery();
    });
    await pg.evaluate(() => [...document.querySelectorAll('.pvActions button')].find(b => /Use/.test(b.textContent)).click());
    ok('Use adds it', (await pg.evaluate(() => nodes.length)) === 11);
    ok('preview: no errors', !errs.length, errs);
    await b.close();
  };
