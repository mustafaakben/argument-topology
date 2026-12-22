module.exports =
  ({ open, ok, fs, tmp, root }) =>
  async () => {
    const { b, pg, errs, reqs, shot, wait } = await open({ offline: true });
    ok('no network needed to start', reqs.filter(u => !u.includes('fonts')).length === 0, reqs);
    const old = {
      format: 'argument-canvas-v2',
      title: 'Old file',
      connectorMode: 'shared',
      nodes: Object.keys({
        Note: 1,
        Premise: 1,
        Claim: 1,
        Evidence: 1,
        Mechanism: 1,
        Hypothesis: 1,
        Question: 1,
        Gap: 1,
        Counterargument: 1,
        Resolution: 1,
        Conclusion: 1,
        Condition: 1,
        Junction: 1
      }).map((type, i) => ({ id: 'n' + (i + 1), type, text: type + ' text', x: (i % 5) * 280, y: Math.floor(i / 5) * 200 })),
      edges: [
        'Supports',
        'Leads to',
        'Causes',
        'Requires',
        'Contradicts',
        'Qualifies',
        'Explains',
        'Resolves',
        'Expands',
        'Relates to',
        'Joint support',
        'Sufficient pathway'
      ].map((type, i) => ({ id: 'e' + (i + 20), from: 'n' + (i + 1), to: 'n' + (i + 2), type, label: '' })),
      groups: []
    };
    fs.writeFileSync(tmp + '/old.json', JSON.stringify(old));
    const inp = await pg.$('#openInput');
    await inp.uploadFile(tmp + '/old.json');
    await wait(300);
    await shot('open');
    await pg.click('#askOk');
    await wait(400);
    let s = await pg.evaluate(() => ({ n: nodes.length, e: edges.length, t: $('name').value, v: versions.length }));
    ok('opens original JSON', s.n === 13 && s.e === 12 && s.t === 'Old file' && s.v === 1, s);
    await shot('alltypes');
    const round = await pg.evaluate(() => {
      const d = parseMap('Here you go:\n```json\n' + JSON.stringify(data()) + '\n```');
      return JSON.stringify(d.nodes) === JSON.stringify(valid(data()).nodes) && d.edges.length === edges.length;
    });
    ok('AI reply with prose parses', round);
    const svg = await pg.evaluate(() => {
      const s = exportSVG();
      const d = new DOMParser().parseFromString(s.svg, 'image/svg+xml');
      return {
        bad: !!d.querySelector('parsererror'),
        markers: d.querySelectorAll('marker').length,
        dangling: [...d.querySelectorAll('[marker-end^=url]')].filter(
          p => !d.getElementById(p.getAttribute('marker-end').slice(5, -1))
        ).length
      };
    });
    ok('SVG export valid', !svg.bad && svg.markers > 1 && !svg.dangling, svg);
    await pg.evaluate(() => autoLayout('LR'));
    await pg.waitForFunction(() => !morph && !$('layout').disabled, { timeout: 9000 });
    ok(
      'offline tidy works',
      await pg.evaluate(() => {
        const g = nodes.map(geom);
        return !g.some((a, i) => g.some((b, j) => j > i && overlap(a, b)));
      })
    );
    await wait(500);
    await shot('tidy');
    await inp.uploadFile(root + '/build.js');
    await wait(200);
    ok(
      'bad file gives friendly message',
      await pg.evaluate(() => $('askDialog').open && /could not/.test($('askTitle').textContent))
    );
    await pg.click('#askOk');
    ok('files: no errors', !errs.filter(e => !/ERR_INTERNET/.test(e)).length, errs);
    await b.close();
  };
