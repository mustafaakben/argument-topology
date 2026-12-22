module.exports =
  ({ open, ok, fs, tmp, root }) =>
  async () => {
    const { b, pg, errs, shot, wait } = await open();
    await pg.evaluate(() => openMine());
    await wait(150);
    await shot('minedlg');
    await pg.evaluate(() => {
      $('mineName').value = 'My <b>debate</b> plan';
      $('mineWords').checked = true;
      $('mineSave').click();
      openGallery();
    });
    await pg.evaluate(() => {
      galGroup = 'all';
      galPick = allTemplates()[0].name;
      drawGallery();
    });
    await wait(150);
    await shot('mine');
    let s = await pg.evaluate(() => {
      $('gallery').close();
      nodes = [];
      edges = [];
      galMode = 'blank';
      pickTemplate(allTemplates()[0]);
      const a =
        nodes.length === 4 && edges.map(e => e.type).join() === 'Supports,Qualifies,Leads to' && nodes.every(n => !n.text);
      nodes = [];
      edges = [];
      galMode = 'example';
      pickTemplate(allTemplates()[0]);
      return [a, nodes.every(n => n.text), !nodes.map(geom).some((a, i, g) => g.some((c, j) => j > i && overlap(a, c)))];
    });
    ok('own template works blank and as example', s.every(Boolean), s);
    const html = await pg.evaluate(() => buildShare('edit', true)),
      f = tmp + '/mine.html';
    fs.writeFileSync(f, html);
    await pg.reload();
    await wait(250);
    ok('own templates are remembered', (await pg.evaluate(() => mine.length)) === 1);
    const c = await b.createBrowserContext(),
      q = await c.newPage();
    await q.goto('file:///' + f);
    await wait(400);
    ok(
      'shared page carries my templates to someone else',
      await q.evaluate(() => mine.length === 1 && allTemplates().length === 21 && localStorage.getItem(MINE_KEY) === null)
    );
    const tf = tmp + '/tpl.json';
    fs.writeFileSync(
      tf,
      JSON.stringify({
        format: 'argument-templates-v1',
        templates: [
          {
            id: 'abc',
            name: 'Sent',
            nodes: [
              { slot: 'a', type: 'Claim', x: 0, y: 0 },
              { slot: 'b', type: 'Nope', x: 0, y: 1 }
            ],
            edges: [
              { from: 'b', to: 'a', type: 'bad' },
              { from: 'b', to: 'zz' }
            ]
          }
        ]
      })
    );
    await (await q.$('#openInput')).uploadFile(tf);
    await wait(200);
    ok(
      'template files load and are cleaned',
      await q.evaluate(() => {
        const m = mine.find(m => m.id === 'abc');
        return mine.length === 2 && m.nodes[1].type === 'Note' && m.edges.length === 1 && m.edges[0].type === 'Supports';
      })
    );
    ok('mine: no errors', !errs.length, errs);
    await b.close();
  };
