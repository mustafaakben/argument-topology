module.exports =
  ({ open, ok }) =>
  async () => {
    const { b, pg: q, errs, wait } = await open();
    await q.bringToFront();
    const box = i =>
      q.evaluate(i => {
        const r = document.getElementById(nodes[i].id).getBoundingClientRect();
        return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height };
      }, i);
    let a = await box(3),
      x0 = await q.evaluate(() => nodes[3].x);
    await q.mouse.move(a.x, a.y);
    await q.mouse.down();
    await q.mouse.move(a.x + 40, a.y + 90, { steps: 6 });
    await q.mouse.up();
    await wait(100);
    ok('drag moves a note', (await q.evaluate(() => nodes[3].x)) !== x0);
    a = await box(0);
    await q.mouse.click(a.x, a.y);
    await wait(150);
    const port = async s =>
      q.evaluate(s => {
        const r = document.querySelector('.note.selected .port.' + s).getBoundingClientRect();
        return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
      }, s);
    let p = await port('top');
    await q.mouse.click(p.x, p.y);
    await wait(250);
    await q.keyboard.type('Study 2024');
    await q.keyboard.press('Escape');
    await wait(100);
    ok(
      'click + (top) adds evidence, Esc keeps text',
      await q.evaluate(
        () => nodes.at(-1).type === 'Evidence' && nodes.at(-1).text === 'Study 2024' && edges.at(-1).to === nodes[0].id
      )
    );
    const c = await q.evaluate(() => edges.length);
    await q.evaluate(() => {
      fit();
      select(nodes[1].id);
    });
    await wait(100);
    p = await port('right');
    const t = await box(3);
    await q.mouse.move(p.x, p.y);
    await q.mouse.down();
    await q.mouse.move(t.x, t.y, { steps: 10 });
    await q.mouse.up();
    await wait(150);
    ok(
      'drag from objection makes a Contradicts link',
      await q.evaluate(c => edges.length === c + 1 && edges.at(-1).type === 'Contradicts', c)
    );
    await q.evaluate(() => {
      select(null);
      dismissNotice();
    });
    const spot = await q.evaluate(() => {
      for (let y = 120; y < 600; y += 30)
        for (let x = 60; x < 1200; x += 40)
          if (
            document.elementFromPoint(x, y) === canvas &&
            [
              [-30, 0],
              [30, 0],
              [0, -20],
              [0, 20]
            ].every(([a, b]) => document.elementFromPoint(x + a, y + b) === canvas)
          )
            return { x, y };
    });
    await q.mouse.click(spot.x, spot.y, { count: 2 });
    await wait(200);
    ok('double-click opens the type picker', await q.evaluate(() => !menu.hidden));
    await q.keyboard.press('Escape');
    ok('mouse: no errors', !errs.length, errs);
    await b.close();
  };
