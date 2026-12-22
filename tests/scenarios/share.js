module.exports =
  ({ open, ok, fs, tmp, root }) =>
  async () => {
    const { b, pg, errs, shot, wait } = await open();
    await pg.evaluate(() => {
      select(nodes[2].id);
      toggleGaps();
      nodes[0].text = 'Tricky </script><b>x</b> & "q"';
      render();
      after();
    });
    await wait(100);
    await shot('gap');
    const seq = await pg.evaluate(() => {
      startPresent();
      const o = [];
      for (let i = 0; i <= pres.order.length; i++) {
        pres.i = i;
        showPresent();
        const n = nodes[2];
        o.push(document.getElementById(n.id).querySelector('.body').textContent.slice(0, 14));
      }
      pres.i = 1;
      showPresent();
      return { o, len: pres.order.length };
    });
    ok('gap asks then reveals', seq.len === 5 && seq.o[1] === 'What goes here' && seq.o[2] === 'Students shoul', seq);
    await wait(700);
    await shot('gappres');
    await pg.keyboard.press('Escape');
    const mine = await pg.evaluate(() => localStorage.getItem(MAP_KEY));
    const html = await pg.evaluate(() => buildShare('edit', true));
    const f = tmp + '/shared-map.html';
    fs.writeFileSync(f, html);
    const q = await b.newPage();
    const e2 = [];
    q.on('pageerror', e => e2.push(e.message));
    await q.goto('file:///' + f);
    await wait(500);
    let s = await q.evaluate(() => ({
      n: nodes.length,
      t: nodes[0].text,
      a: nodes[2].answer,
      title: document.title,
      key: MAP_KEY,
      embed: !!EMBED
    }));
    ok(
      'shared page opens with map',
      s.n === 4 && s.t.includes('</script>') && !!s.a && s.embed && s.title === 'AI feedback in class',
      s
    );
    await q.evaluate(() => {
      nodes[0].text = 'edited by student';
      render();
      after();
    });
    ok('shared copy never touches own map', (await pg.evaluate(() => localStorage.getItem(MAP_KEY))) === mine);
    await q.reload();
    await wait(300);
    ok('shared copy keeps edits', (await q.evaluate(() => nodes[0].text)) === 'edited by student');
    const h2 = await q.evaluate(() => buildShare('present', false));
    fs.writeFileSync(f.replace('shared-', 'shared2-'), h2);
    await q.goto('file:///' + f.replace('shared-', 'shared2-'));
    await wait(500);
    s = await q.evaluate(() => ({ p: !!pres, a: nodes.some(n => n.answer), t: nodes[0].text }));
    ok('re-share: presents, answers stripped', s.p && !s.a && s.t === 'edited by student', s);
    ok('re-share size stable', Math.abs(h2.length - html.length) < 800, [h2.length, html.length]);
    await pg.bringToFront();
    await pg.evaluate(() => {
      window.print = () => (window.printed = 1);
      printMap();
    });
    await wait(300);
    ok('print prepared', await pg.evaluate(() => window.printed === 1));
    await pg.pdf({ path: tmp + '/print.pdf', preferCSSPageSize: true });
    await pg.emulateMediaType('print');
    await shot('print');
    await pg.emulateMediaType('screen');
    await pg.evaluate(() => openShare());
    await wait(200);
    await shot('share');
    ok('share: no errors', !errs.length && !e2.length, [errs, e2]);
    await b.close();
  };
