module.exports =
  ({ open, ok, fs, tmp, root }) =>
  async () => {
    const { b, pg, errs, shot, wait } = await open();
    await pg.evaluate(() => {
      nodes = [];
      edges = [];
      render();
    });
    await pg.click('#startReading');
    await wait(150);
    await shot('readpaste');
    const btn = t =>
      pg.evaluate(t => [...document.querySelectorAll('#reading button')].find(b => b.textContent === t).click(), t);
    await btn('Use a sample');
    await btn('Start highlighting');
    await wait(150);
    const line = async i => {
      const p = await pg.evaluate(i => {
        const r = document.querySelector('[data-line="' + i + '"]').getClientRects()[0];
        return [r.x + 20, r.y + 10];
      }, i);
      await pg.mouse.click(...p);
      await wait(80);
    };
    ok('sample splits into 6 sentences', (await pg.evaluate(() => sentencesOf(reading.text).length)) === 6);
    await line(5);
    await pg.keyboard.press('5');
    await wait(80);
    await line(0);
    await pg.keyboard.press('1');
    await wait(80);
    let s = await pg.evaluate(() => ({
      t: nodes.map(n => n.type).join(),
      e: edges.map(e => e.type).join(),
      sel: nodes.findIndex(n => n.id === selected)
    }));
    ok('sentence clicks make linked notes', s.t === 'Conclusion,Claim' && s.e === 'Leads to' && s.sel === 0, s);
    await pg.evaluate(() => select(nodes[1].id));
    await line(1);
    await pg.keyboard.press('2');
    await wait(80);
    await line(3);
    await pg.keyboard.press('4');
    await wait(250);
    await shot('read');
    s = await pg.evaluate(() => ({
      m: document.querySelectorAll('.readMark').length,
      over: nodes.map(geom).some((a, i, g) => g.some((c, j) => j > i && overlap(a, c))),
      e: edges.map(e => e.type).join()
    }));
    ok('marks shown, no overlapping notes', s.m === 4 && !s.over && s.e === 'Leads to,Supports,Contradicts', s);
    // select a few words with the mouse
    const w = await pg.evaluate(() => {
      const sp = document.querySelector('[data-line="2"]').firstChild,
        r = document.createRange();
      r.setStart(sp, 0);
      r.setEnd(sp, 14);
      const b = r.getBoundingClientRect();
      return [b.left + 1, b.top + 8, b.right - 1];
    });
    await pg.mouse.move(w[0], w[1]);
    await pg.mouse.down();
    await pg.mouse.move(w[2], w[1], { steps: 6 });
    await wait(60);
    await pg.mouse.up();
    await wait(100);
    await pg.keyboard.press('3');
    await wait(100);
    s = await pg.evaluate(() => [nodes.at(-1).type, nodes.at(-1).quote]);
    ok('selected words become a note', s[0] === 'Evidence' && s[1] === 'Tired students', s);
    s = await pg.evaluate(() => {
      const b = document.querySelector('.readText');
      b.focus();
      const k = x => b.dispatchEvent(new KeyboardEvent('keydown', { key: x, bubbles: true }));
      for (let i = 0; i < 5; i++) k('ArrowDown');
      k('Enter');
      const o = !menu.hidden;
      hideMenu();
      return o;
    });
    ok('keyboard picks a sentence', s);
    await pg.evaluate(() => {
      select(null);
      document.querySelector('.readMark').click();
    });
    ok('mark leads to its note', (await pg.evaluate(() => nodes.find(n => n.id === selected)?.type)) === 'Claim');
    s = await pg.evaluate(() => {
      const n0 = nodes.length;
      undoAction();
      const u = nodes.length;
      redoAction();
      const d = valid(JSON.parse(JSON.stringify(data())));
      checkpoint('r');
      return {
        u: n0 - u,
        r: d.reading.text === reading.text,
        q: d.nodes[0].quote === nodes[0].quote,
        cur: currentMatches(versions[0])
      };
    });
    ok('reading survives undo, file and versions', s.u === 1 && s.r && s.q && s.cur, s);
    await pg.reload();
    await wait(300);
    ok('reading survives reload', await pg.evaluate(() => !!reading && nodes.length === 5));
    await pg.evaluate(() => {
      appendArgument(
        valid({
          title: 'x',
          nodes: [{ id: 'a1', type: 'Claim', text: 'z', quote: 'zz', x: 0, y: 0 }],
          edges: [],
          reading: { text: 'other zz' }
        })
      );
    });
    ok('foreign quotes dropped on merge', await pg.evaluate(() => !nodes.at(-1).quote));
    ok('reading: no errors', !errs.length, errs);
    await b.close();
  };
