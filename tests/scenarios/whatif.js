module.exports =
  ({ open, ok, fs, tmp, root }) =>
  async () => {
    const { b, pg, errs, shot, wait } = await open();
    const snap = await pg.evaluate(() => snapshot());
    await pg.keyboard.press('x');
    await wait(100);
    const at = i =>
      pg.evaluate(i => {
        const r = document.getElementById(nodes[i].id).getBoundingClientRect();
        return [r.x + r.width / 2, r.y + r.height / 2];
      }, i);
    await pg.mouse.click(...(await at(0)));
    await wait(500);
    await shot('whatif');
    let r = await pg.evaluate(() => [...consequences(whatIf.out).fallen].map(id => nodes.find(n => n.id === id).type).join());
    ok('sole reason falls: claim and conclusion follow', r === 'Claim,Conclusion', r);
    await pg.mouse.click(...(await at(0)));
    ok('click again restores', (await pg.evaluate(() => whatIf.out.size)) === 0);
    await pg.click('#whatWeak');
    ok('weak point is the premise', await pg.evaluate(() => [...whatIf.out][0] === nodes[0].id));
    await pg.keyboard.press('Escape');
    ok(
      'what if leaves map unchanged',
      (await pg.evaluate(() => snapshot())) === snap && (await pg.evaluate(() => !document.querySelector('.w-out,.w-fall')))
    );
    r = await pg.evaluate(() => {
      const run = (es, out) => {
        nodes = ['a', 'b', 'c', 'k'].map((id, i) => ({ id, type: 'Claim', text: id, x: i * 300, y: 0 }));
        edges = es.map(([from, to, type], i) => ({ id: 'e' + i, from, to, type, label: '' }));
        const s = consequences(new Set(out));
        return [...s.fallen].join('') + '/' + [...s.weaker.keys()].join('') + '/' + [...s.reopened].join('');
      };
      return {
        indep: run(
          [
            ['a', 'k', 'Supports'],
            ['b', 'k', 'Supports']
          ],
          ['a']
        ),
        joint: run(
          [
            ['a', 'k', 'Joint support'],
            ['b', 'k', 'Joint support']
          ],
          ['a']
        ),
        jointPlus: run(
          [
            ['a', 'k', 'Joint support'],
            ['b', 'k', 'Joint support'],
            ['c', 'k', 'Supports']
          ],
          ['a']
        ),
        needs: run(
          [
            ['k', 'a', 'Requires'],
            ['b', 'k', 'Supports']
          ],
          ['a']
        ),
        objection: run([['a', 'k', 'Contradicts']], ['a']),
        reply: run(
          [
            ['a', 'b', 'Resolves'],
            ['b', 'k', 'Contradicts']
          ],
          ['a']
        ),
        loop: run(
          [
            ['a', 'b', 'Supports'],
            ['b', 'a', 'Supports'],
            ['c', 'a', 'Supports']
          ],
          ['c']
        )
      };
    });
    ok(
      'logic table',
      JSON.stringify(r) ===
        JSON.stringify({
          indep: '/k/',
          joint: 'k//',
          jointPlus: '/k/',
          needs: 'k//',
          objection: '//',
          reply: '//b',
          loop: '/a/'
        }),
      r
    );
    await pg.evaluate(() => {
      nodes = [];
      edges = [];
      insert(T[14]);
      startWhatIf(nodes[0].id);
    });
    ok('necessary chain template falls through', (await pg.evaluate(() => consequences(whatIf.out).fallen.size)) === 4);
    await pg.click('#file');
    ok('toolbar leaves test and opens menu', await pg.evaluate(() => !whatIf && !menu.hidden));
    await pg.setViewport({ width: 1210, height: 700 });
    await wait(100);
    ok(
      'toolbar fits 1210px',
      await pg.evaluate(() => $('top').scrollWidth <= $('top').clientWidth),
      await pg.evaluate(() => $('top').scrollWidth)
    );
    ok('whatif: no errors', !errs.length, errs);
    await b.close();
  };
