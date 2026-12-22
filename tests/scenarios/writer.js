module.exports =
  ({ open, ok, fs, tmp, root }) =>
  async () => {
    const { b, pg, errs, shot, wait } = await open();
    await pg.evaluate(() => {
      nodes = [];
      edges = [];
      render();
      openGallery();
    });
    await wait(150);
    await pg.evaluate(() =>
      [...document.querySelectorAll('.pvActions button')].find(b => /step by step/.test(b.textContent)).click()
    );
    await wait(100);
    const words = ['Main point', 'First', 'Second', 'Third', 'Fourth'];
    for (let i = 0; i < 5; i++) {
      await pg.keyboard.type(words[i]);
      if (i === 2) {
        await wait(550);
        await shot('write');
      }
      await pg.keyboard.press('Enter');
      await wait(40);
    }
    let s = await pg.evaluate(() => [nodes.map(n => n.templateSlot + n.text).join(), !writer, $('notice').textContent]);
    ok(
      'writing fills notes in reasoning order',
      s[0] === 'A1First,A2Second,A3Third,A4Fourth,KMain point' && s[1] && /Every note/.test(s[2]),
      s
    );
    await pg.evaluate(() => {
      nodes = [];
      edges = [];
      startWriter(insert(T[0]));
    });
    await pg.keyboard.type('Half');
    await pg.keyboard.press('Escape');
    ok('Esc keeps text and stops', await pg.evaluate(() => !writer && nodes.find(n => n.type === 'Conclusion').text === 'Half'));
    await pg.evaluate(() => startWriter());
    await pg.evaluate(() => {
      const id = writer.list[0];
      nodes = nodes.filter(n => n.id !== id);
      edges = edges.filter(e => e.from !== id && e.to !== id);
      render();
    });
    await pg.keyboard.press('Enter');
    await wait(60);
    await pg.evaluate(() => startPresent());
    ok('present closes writer safely', await pg.evaluate(() => !writer && !!pres));
    await pg.keyboard.press('Escape');
    ok('writer: no errors', !errs.length, errs);
    await b.close();
  };
