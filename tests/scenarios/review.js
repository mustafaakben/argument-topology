module.exports =
  ({ open, ok, fs, tmp, root }) =>
  async () => {
    const { b, pg, errs, shot, wait } = await open();
    await pg.keyboard.press('k');
    await wait(150);
    await shot('review');
    let q = await pg.evaluate(() => findQuestions().map(q => q.key));
    ok('starter raises reply+proof only', q.length === 2 && q[0].startsWith('reply') && q[1] === 'proof', q);
    await pg.click('#review .fix');
    await wait(200);
    await pg.keyboard.type('Ask them to explain one change');
    await pg.keyboard.press('F2').catch(() => {});
    await pg.evaluate(() => finishEdit());
    q = await pg.evaluate(() => findQuestions().map(q => q.key));
    ok('one-click fix resolves question', !q.some(k => k.startsWith('reply')), q);
    await shot('review2');
    q = await pg.evaluate(() => {
      const c = nodes.find(n => n.type === 'Claim'),
        p = nodes.find(n => n.type === 'Premise');
      edges.push({ id: 'zz', from: c.id, to: p.id, type: 'Supports', label: '' });
      return findQuestions().map(q => q.key);
    });
    ok(
      'detects circular reasoning',
      q.some(k => k.startsWith('loop')),
      q
    );
    const sides = await pg.evaluate(() =>
      ['left', 'right', 'top', 'bottom'].map(s => {
        const c = nodes.find(n => n.type === 'Claim').id;
        newNeighbor(c, s);
        finishEdit();
        const e = edges.at(-1);
        return [nodes.at(-1).type, e.type, e.to === c].join();
      })
    );
    ok(
      '+ sides mean different ideas',
      sides.join('|') === 'Premise,Supports,true|Claim,Leads to,false|Evidence,Supports,true|Counterargument,Contradicts,true',
      sides
    );
    const sib = await pg.evaluate(() => {
      const p = nodes.find(n => n.type === 'Premise');
      linked(p.id, null, null, false);
      finishEdit();
      const e = edges.at(-1);
      return nodes.at(-1).type === 'Premise' && e.from === nodes.at(-1).id;
    });
    ok('Enter adds sibling reason', sib);
    await wait(100);
    await shot('sides');
    ok('review: no errors', !errs.length, errs);
    await b.close();
  };
