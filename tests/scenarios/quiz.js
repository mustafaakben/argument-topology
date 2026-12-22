module.exports =
  ({ open, ok, fs, tmp, root }) =>
  async () => {
    const { b, pg, errs, shot, wait } = await open();
    await pg.click('#templates');
    await wait(200);
    await pg.click('.quizStart');
    await wait(80);
    await shot('quiz');
    await pg.evaluate(() => document.querySelectorAll('.quizA')[3].click());
    await pg.evaluate(() => document.querySelectorAll('.quizA')[0].click());
    await wait(80);
    await shot('quizend');
    ok(
      'quiz picks a template and previews it',
      await pg.evaluate(
        () =>
          galPick === 'Counterargument-and-resolution' &&
          document.querySelector('#galView h3').textContent === 'Answer an objection'
      )
    );
    const s = await pg.evaluate(() => {
      const found = [];
      let deep = 0;
      const go = (q, d) =>
        q.a.forEach(([, n]) => {
          if (typeof n === 'string') {
            found.push(n);
            deep = Math.max(deep, d);
          } else go(n, d + 1);
        });
      go(QUIZ, 1);
      return [found.length, new Set(found).size, found.every(n => TINFO[n]), deep];
    });
    ok('all 20 reachable in three questions or fewer', s.join() === '20,20,true,3', s);
    ok('quiz: no errors', !errs.length, errs);
    await b.close();
  };
