module.exports =
  ({ open, ok, fs, tmp, root }) =>
  async () => {
    const { b, pg, errs, shot, wait } = await open();
    // teacher keeps the original; the "student" copy is edited and arrives as a shared page
    const html = await pg.evaluate(() => {
      const keep = snapshot(),
        own = JSON.parse(keep);
      nodes[1].text = 'Students may accept a rewrite without learning from it.';
      const gone = nodes[0].id;
      nodes = nodes.filter(n => n.id !== gone);
      edges = edges.filter(e => e.from !== gone);
      edges.find(e => e.type === 'Qualifies').type = 'Contradicts';
      const id = uid();
      nodes.push({ id, type: 'Evidence', text: 'A survey of forty students', x: 0, y: -160 });
      edges.push({ id: eid(), from: id, to: nodes.find(n => n.type === 'Claim').id, type: 'Supports', label: '' });
      $('name').value = 'Student draft';
      const h = buildShare('edit', true);
      nodes = own.nodes;
      edges = own.edges;
      $('name').value = own.title;
      render();
      after();
      return h;
    });
    const f = tmp + '/student.html';
    fs.writeFileSync(f, html);
    const snap = await pg.evaluate(() => snapshot());
    await (await pg.$('#compareInput')).uploadFile(f);
    await wait(500);
    await shot('compare');
    let s = await pg.evaluate(() => {
      const r = cmp.result;
      return [
        r.same.length,
        r.changed.length,
        r.here.length,
        r.there.length,
        r.links.map(l => l.kind + l.type + l.was).join(),
        cmp.name,
        document.querySelectorAll('.ghostNote').length
      ];
    });
    ok(
      'finds same, changed, missing, added, link change',
      JSON.stringify(s) === JSON.stringify([2, 1, 1, 1, 'changedQualifiesContradicts', 'Student draft', 1]),
      s
    );
    ok(
      'word changes shown',
      (await pg.evaluate(
        () =>
          [...document.querySelectorAll('#review article del')].map(d => d.textContent).join('|') +
          '/' +
          [...document.querySelectorAll('#review article ins')].map(d => d.textContent).join('|')
      )) === 'learning from it./understanding what was unclear.',
      await pg.evaluate(() => document.querySelector('#review article').textContent)
    );
    ok('comparing changes nothing', (await pg.evaluate(() => snapshot())) === snap);
    ok('ghost does not cover notes', await pg.evaluate(() => !cmp.ghosts.some(g => nodes.some(n => overlap(g, geom(n))))));
    await pg.evaluate(() => [...document.querySelectorAll('#review .fix')].find(b => b.textContent === 'Add to my map').click());
    await wait(200);
    s = await pg.evaluate(() => [nodes.length, edges.length, cmp.result.there.length, edges.at(-1).type]);
    ok('Add to my map brings note and link', s.join() === '5,4,0,Supports', s);
    await shot('compare2');
    await pg.evaluate(() => {
      undoAction();
    });
    ok('undo while comparing', await pg.evaluate(() => nodes.length === 4 && cmp.result.there.length === 1));
    await pg.evaluate(() => {
      canvas.focus();
      select(null);
    });
    await pg.keyboard.press('Escape');
    ok(
      'Esc ends comparison cleanly',
      await pg.evaluate(() => !cmp && $('review').hidden && !document.querySelector('.ghostNote,.c-here,.c-changed'))
    );
    s = await pg.evaluate(() => {
      const o = (id, text, type = 'Claim') => ({ id, type, text, x: 0, y: 0 });
      const m = (a, b) => [...matchMaps(a, b)].map(p => p.join('-')).join();
      return [
        m([o('n1', 'Dogs are loyal pets')], [o('n1', 'Taxes should rise now')]),
        m([o('a', 'Later starts help tired teenagers sleep')], [o('b', 'Later starts help teenagers sleep')]),
        m(
          [o('n1', 'one idea'), o('n2', 'two idea'), o('n3', '')],
          [o('n1', 'one idea'), o('n2', 'two idea'), o('n3', 'filled in')]
        )
      ];
    });
    ok('matching rules', s[0] === '' && s[1] === 'b-a' && s[2].includes('n3-n3'), s);
    await pg.evaluate(() => {
      checkpoint('Before');
      nodes[0].text += ' More.';
      render();
      after();
      openHistory();
    });
    await wait(150);
    await shot('versions');
    await pg.evaluate(() => [...document.querySelectorAll('.version-row button')].find(b => b.textContent === 'Compare').click());
    await wait(100);
    ok('compare with a version', (await pg.evaluate(() => cmp.result.changed.length)) === 1);
    await pg.click('#check');
    ok('Check replaces Compare', await pg.evaluate(() => !cmp && !$('review').hidden && /Check/.test($('review').textContent)));
    await (await pg.$('#openInput')).uploadFile(f);
    await wait(300);
    ok(
      'Open accepts a shared page',
      await pg.evaluate(() => $('askDialog').open && /Student draft/.test($('askTitle').textContent))
    );
    await pg.click('#askCancel');
    const t = await pg.evaluate(() => {
      const big = [];
      for (let i = 0; i < 150; i++)
        big.push({
          id: 'z' + i,
          type: 'Claim',
          text: 'Idea number ' + i + ' about topic ' + (i % 13),
          x: (i % 12) * 260,
          y: Math.floor(i / 12) * 150
        });
      nodes = big.map(n => ({ ...n }));
      edges = [];
      render();
      const t0 = performance.now();
      startCompare(
        valid({ title: 'Big', nodes: big.map(n => ({ ...n, id: 'q' + n.id, text: n.text + ' again' })), edges: [] }),
        'Big'
      );
      return Math.round(performance.now() - t0);
    });
    ok('150 notes compare quickly', t < 2500, t);
    ok('compare: no errors', !errs.length, errs);
    await b.close();
  };
