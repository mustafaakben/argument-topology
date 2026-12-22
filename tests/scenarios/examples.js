module.exports =
  ({ open, ok, fs, tmp, root }) =>
  async () => {
    const { b, pg, errs, shot, wait } = await open({ offline: true });
    await pg.click('#templates');
    await wait(200);
    ok('no example toggle until a file is loaded', await pg.evaluate(() => $('galMode').hidden));
    await (await pg.$('#examplesInput')).uploadFile(root + '/examples/everyday-education.json');
    await wait(250);
    let s = await pg.evaluate(() => ({
      n: packs[0]?.examples.length,
      miss: T.flatMap(t => {
        const e = examplesFor(t[0])[0];
        return e
          ? templateOf(t)
              .nodes.filter(n => !e.notes[n.slot] && !n.text)
              .map(n => t[0] + ':' + n.slot)
          : [t[0]];
      }),
      shown: !$('galMode').hidden
    }));
    ok('20 complete examples load', s.n === 20 && !s.miss.length && s.shown, s);
    await shot('ex');
    s = await pg.evaluate(() =>
      T.map(t => {
        nodes = [];
        edges = [];
        insert(withExample(allTemplates().find(x => x.name === t[0])));
        return nodes.every(n => n.text) && !nodes.map(geom).some((a, i, g) => g.some((c, j) => j > i && overlap(a, c)))
          ? null
          : t[0];
      }).filter(Boolean)
    );
    ok('every example fills its template without overlap', !s.length, s);
    await shot('exmap');
    await pg.reload();
    await wait(300);
    ok('examples are remembered', await pg.evaluate(() => packs.length === 1 && packs[0].examples.length === 20));
    fs.writeFileSync(tmp + '/badex.json', '{"format":"argument-examples-v1","examples":[{"template":"nope"}]}');
    await pg.evaluate(() => openGallery());
    await (await pg.$('#examplesInput')).uploadFile(tmp + '/badex.json');
    await wait(200);
    ok('bad examples file is refused kindly', await pg.evaluate(() => $('askDialog').open && packs.length === 1));
    await pg.click('#askOk');
    await pg.evaluate(() => $('gallery').close());
    await (await pg.$('#openInput')).uploadFile(root + '/examples/everyday-education.json');
    await wait(200);
    ok('File > Open also accepts examples', await pg.evaluate(() => $('gallery').open && packs.length === 1));
    ok('examples: no errors', !errs.filter(e => !/ERR_INTERNET/.test(e)).length, errs);
    await b.close();
  };
