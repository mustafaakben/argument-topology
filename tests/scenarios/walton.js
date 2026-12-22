// The sample Walton schemes are a separate file that loads like any other template file.
const path = require('path');
module.exports =
  ({ open, ok, root }) =>
  async () => {
    const { b, pg, errs, shot, wait } = await open();
    await pg.click('#templates');
    await (await pg.$('#examplesInput')).uploadFile(path.join(root, 'examples/walton-schemes.json'));
    await wait(300);
    await shot('walton-gallery');
    const seen = await pg.evaluate(() => ({ n: mine.length, mode: galMode, text: $('galView').textContent.replace(/\s+/g, '') }));
    ok(
      'five schemes load with their words showing',
      seen.n === 5 && seen.mode === 'example' && seen.text.includes('realexpert'),
      seen
    );
    for (let i = 0; i < 5; i++) {
      const s = await pg.evaluate(i => {
        nodes = [];
        edges = [];
        groups = [];
        render();
        const t = mineTemplate(mine[i]);
        galPick = t.name;
        galMode = 'example';
        pickTemplate(t);
        const g = nodes.map(geom);
        return {
          name: mine[i].name,
          empty: nodes.filter(n => !n.text).length,
          questions: nodes.filter(n => n.type === 'Question').length,
          ends: nodes.filter(n => !edges.some(e => e.from === n.id)).length,
          over: g.some((a, x) => g.some((c, y) => y > x && overlap(a, c)))
        };
      }, i);
      await wait(250);
      await shot('walton-' + i);
      ok('scheme is complete: ' + s.name, !s.empty && s.questions >= 2 && s.ends === 1 && !s.over, s);
    }
    ok('walton: no errors', !errs.length, errs);
    await b.close();
  };
