module.exports =
  ({ open, ok, fs, tmp, root }) =>
  async () => {
    const { b, pg, errs, shot, wait } = await open();
    await shot('first');
    await pg.keyboard.press('n');
    await wait(150);
    await shot('picker');
    await pg.keyboard.press('3');
    await wait(200);
    await pg.keyboard.type('Survey data');
    await pg.keyboard.down('Control');
    await pg.keyboard.press('Enter');
    await pg.keyboard.up('Control');
    let s = await pg.evaluate(() => ({ n: nodes.length, t: nodes.at(-1).type, x: nodes.at(-1).text }));
    ok('N + digit adds typed note', s.n === 5 && s.t === 'Evidence' && s.x === 'Survey data', s);
    await pg.keyboard.press('Tab');
    await wait(200);
    await pg.keyboard.type('Linked');
    await pg.keyboard.press('Escape');
    await wait(100);
    s = await pg.evaluate(() => [nodes.length, edges.length]);
    ok('Tab adds linked', s[0] === 6 && s[1] === 4, s);
    const z = async () => {
      await pg.keyboard.down('Control');
      await pg.keyboard.press('z');
      await pg.keyboard.up('Control');
    };
    ok('Esc keeps text', (await pg.evaluate(() => nodes.at(-1).text)) === 'Linked');
    await z();
    ok('undo 1 removes text only', await pg.evaluate(() => nodes.length === 6 && nodes.at(-1).text === ''));
    await z();
    ok('undo', (await pg.evaluate(() => nodes.length)) === 5);
    await pg.evaluate(() => {
      select(null);
      selectLine(edges[1]);
    });
    await wait(150);
    await shot('edge');
    await pg.evaluate(() => openEdge(edges[1]));
    await wait(100);
    await shot('edgemenu');
    await pg.keyboard.press('2');
    await wait(100);
    ok('digit sets link type', (await pg.evaluate(() => edges[1].type)) === 'Contradicts');
    await pg.evaluate(() => select(nodes[0].id));
    await pg.evaluate(() => canvas.focus());
    await pg.keyboard.press('ArrowRight');
    ok('arrow key walks', await pg.evaluate(() => selected !== nodes[0].id));
    await wait(100);
    await shot('note');
    await pg.click('#file');
    await wait(100);
    await shot('file');
    await pg.keyboard.press('Escape');
    ok('esc closes menu', await pg.evaluate(() => menu.hidden));
    await pg.click('#more');
    await wait(100);
    await shot('more');
    await pg.keyboard.press('Escape');
    await pg.evaluate(() => {
      setSelection([nodes[0].id, nodes[1].id]);
      makeGroup();
    });
    await wait(150);
    await shot('ask');
    await pg.keyboard.press('Enter');
    await wait(200);
    ok('group via dialog', (await pg.evaluate(() => groups.length)) === 1);
    await pg.evaluate(() => {
      toggleGroup(groups[0]);
    });
    await wait(100);
    ok('collapse', await pg.evaluate(() => !!document.querySelector('.group-proxy')));
    await pg.evaluate(() => startPresent());
    ok('present expands groups', await pg.evaluate(() => !groups[0].collapsed));
    await pg.keyboard.press('Escape');
    ok('groups restored after present', await pg.evaluate(() => groups[0].collapsed && !pres));
    const canon = () => {
      const f = o =>
        Array.isArray(o)
          ? o.map(f)
          : o && typeof o === 'object'
            ? Object.fromEntries(
                Object.keys(o)
                  .sort()
                  .map(k => [k, f(o[k])])
              )
            : o;
      return JSON.stringify(f(JSON.parse(snapshot())));
    };
    const before = await pg.evaluate(canon);
    await pg.reload();
    await wait(400);
    const now = await pg.evaluate(canon);
    ok('reload keeps work', now === before, [before, now]);
    ok('build: no errors', !errs.length, errs);
    await b.close();
  };
