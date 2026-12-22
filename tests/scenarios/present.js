module.exports =
  ({ open, ok, fs, tmp, root }) =>
  async () => {
    const { b, pg, errs, shot, wait } = await open();
    const snap = await pg.evaluate(() => snapshot());
    await pg.keyboard.press('p');
    await wait(700);
    await shot('pres1');
    const seq = [];
    for (let i = 0; i < 5; i++) {
      seq.push(
        await pg.evaluate(() => (pres.i < pres.order.length ? nodes.find(n => n.id === pres.order[pres.i]).type : 'whole'))
      );
      if (i === 2) {
        await wait(700);
        await shot('pres3');
      }
      await pg.keyboard.press('ArrowRight');
    }
    await wait(700);
    await shot('pres5');
    ok('objection follows claim, conclusion last', seq.join() === 'Premise,Claim,Counterargument,Conclusion,whole', seq);
    await pg.click('#presPrev');
    await pg.click('#presExit');
    await wait(100);
    ok('present leaves map unchanged', (await pg.evaluate(() => snapshot())) === snap);
    await pg.evaluate(() => insert(T[19]));
    await pg.evaluate(() => startPresent());
    await wait(100);
    ok('big template presents', (await pg.evaluate(() => pres.order.length)) > 10);
    ok('present: no errors', !errs.length, errs);
    await b.close();
  };
