// Work saved by one of the early single files must appear when someone opens this version.
module.exports =
  ({ open, ok }) =>
  async () => {
    const map = (title, text) =>
      JSON.stringify({ title, nodes: [{ id: 'n1', type: 'Claim', text, x: 0, y: 0 }], edges: [], groups: [], seq: 2 });
    const version = [{ id: 'a', name: 'Kept', at: new Date().toISOString(), state: { title: 'Kept', nodes: [], edges: [] } }];
    const { b, pg, errs, wait } = await open({
      storage: {
        'argument-topology-v011': map('Older', 'older'),
        'argument-topology-v020': map('Mine', 'from v020'),
        'argument-topology-prefs-v020': '{"dark":true}',
        'argument-topology-versions-v020': JSON.stringify(version)
      }
    });
    const now = () =>
      pg.evaluate(() => ({ text: nodes[0].text, title: $('name').value, dark: prefs.dark, versions: versions.length }));
    let s = await now();
    ok('newest early file carries over', s.text === 'from v020' && s.title === 'Mine' && s.dark && s.versions === 1, s);
    await pg.evaluate(() => {
      nodes[0].text = 'changed here';
      render();
      after();
    });
    s = await pg.evaluate(() =>
      [localStorage.getItem('argument-topology-map'), localStorage.getItem('argument-topology-v020')].map(
        m => JSON.parse(m).nodes[0].text
      )
    );
    ok('early file keeps its own copy', s.join() === 'changed here,from v020', s);
    await pg.reload();
    await wait(300);
    ok('later visits use the permanent copy', (await now()).text === 'changed here');
    ok('upgrade: no errors', !errs.length, errs);
    await b.close();
  };
