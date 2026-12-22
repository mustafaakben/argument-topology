// The first screen stays simple, and nothing that moved to the menu is lost.
module.exports =
  ({ open, ok }) =>
  async () => {
    const { b, pg, errs, shot, wait } = await open();
    await shot('simple-first');
    const shown = () =>
      pg.evaluate(() =>
        [...document.querySelectorAll('#top .topaction')].filter(x => x.offsetWidth).map(x => x.textContent.trim())
      );
    let s = await shown();
    ok('only the main tools are in view', s.join() === 'Note,Templates,Check,File,Present', s);
    const choose = async label => {
      await pg.click('#more');
      await wait(80);
      await pg.evaluate(l => [...menu.querySelectorAll('button')].find(x => x.textContent.startsWith(l)).click(), label);
      await wait(150);
    };
    await pg.click('#more');
    await wait(80);
    await shot('simple-more');
    await pg.keyboard.press('Escape');
    await choose('Connect notes');
    s = await shown();
    ok('Connect starts from the menu, and its button appears', (await pg.evaluate(() => connecting)) && s.includes('Connect'), s);
    await pg.click('#connect');
    ok('the same button stops connecting', await pg.evaluate(() => !connecting && !$('connect').offsetWidth));
    await choose('What if');
    await shot('simple-whatif');
    ok('What if starts from the menu', await pg.evaluate(() => !!whatIf && $('whatif').offsetWidth > 0));
    await pg.click('#whatif');
    ok('the same button leaves it', await pg.evaluate(() => !whatIf && !$('whatif').offsetWidth));
    await choose('Tidy the map');
    ok(
      'Tidy opens its menu on screen',
      await pg.evaluate(() => {
        const r = menu.getBoundingClientRect();
        return !menu.hidden && r.left >= 0 && r.right <= innerWidth && /Two sides/.test(menu.textContent);
      })
    );
    await pg.keyboard.press('Escape');

    const covered = () =>
      pg.evaluate(() => {
        const bars = ['guide', 'bottom', 'top']
            .map(id => $(id))
            .filter(x => x.offsetWidth)
            .map(x => x.getBoundingClientRect()),
          hit = (a, c) => a.left < c.right && c.left < a.right && a.top < c.bottom && c.top < a.bottom;
        const notes = [...document.querySelectorAll('#notes .note')].map(x => x.getBoundingClientRect());
        return {
          hint: !$('guide').hidden,
          notes: notes.filter(n => bars.some(x => hit(n, x))).length,
          bars: bars.length === 3 && hit(bars[0], bars[1])
        };
      });
    const text =
      'Conclusion: A\n' +
      Array.from({ length: 7 }, (_, i) => '  because: Reason ' + i + '\n    evidence: Something that shows it').join('\n');
    for (const [w, h] of [
      [1366, 768],
      [1024, 768],
      [820, 1180],
      [390, 760]
    ]) {
      await pg.setViewport({ width: w, height: h });
      await pg.evaluate(t => {
        nodes = [];
        loadMap(valid(parseText(t)));
        showGuide(true);
        fit();
      }, text);
      await wait(350);
      await shot('simple-' + w);
      const c = await covered(),
        wide = await pg.evaluate(() => $('top').scrollWidth - $('top').clientWidth);
      ok('nothing covers a note at ' + w + ' wide', c.hint && !c.notes && !c.bars && wide <= 0, [c, wide]);
    }
    ok(
      'the bottom bar fits a phone',
      await pg.evaluate(() => $('bottom').getBoundingClientRect().left >= 0 && $('fit').offsetWidth > 0)
    );
    // Found on an iPad: the + for adding a reason vanished when arrows filled that side.
    const missing = [];
    for (const w of [390, 820, 1366]) {
      await pg.setViewport({ width: w, height: 800 });
      missing.push(
        ...(await pg.evaluate(w => {
          fit();
          return nodes.flatMap(n => {
            select(n.id);
            return [...$(n.id).querySelectorAll('.port.left')]
              .filter(p => !p.offsetWidth || p.hasAttribute('data-blocked'))
              .map(() => w + ' ' + n.text);
          });
        }, w))
      );
    }
    ok('every note can always be given a reason', !missing.length, missing);
    // Found in Safari: arrowheads must carry their own colour.
    ok(
      'every arrow has a head in its own colour',
      await pg.evaluate(
        () =>
          [...paths.values()].every(p => {
            const m = $(p.ink.getAttribute('marker-end').slice(5, -1));
            return m && m.firstChild.getAttribute('stroke') === p.color;
          }) && !document.documentElement.outerHTML.includes('"context-stroke"')
      )
    );
    ok('templates are there on a phone', await pg.evaluate(() => $('templates').offsetWidth > 0));
    // Found while making the README pictures: a tool in use must not push Present off the screen, even with a long title.
    const pushed = [];
    for (const w of [390, 660, 900, 1081, 1200]) {
      await pg.setViewport({ width: w, height: 760 });
      await wait(60);
      pushed.push(
        await pg.evaluate(w => {
          $('name').value = 'A rather long title for one argument map about school';
          startWhatIf();
          const over = Math.round($('present').getBoundingClientRect().right - innerWidth);
          endWhatIf();
          return over > 0 ? w + ': ' + over : '';
        }, w)
      );
    }
    ok('Present stays on screen while a tool is in use', !pushed.join(''), pushed);
    await pg.setViewport({ width: 390, height: 760 });
    await pg.evaluate(() => openGallery());
    await wait(200);
    await shot('phone-templates');
    const inside = sel =>
      pg.evaluate(q => {
        const d = $('gallery').getBoundingClientRect(),
          x = document.querySelector(q)?.getBoundingClientRect();
        return !!x && x.width > 0 && x.left >= d.left && x.right <= d.right && x.top >= d.top && x.bottom <= d.bottom;
      }, sel);
    ok(
      'a phone can close Templates and use one',
      (await inside('.galHead > button')) && (await inside('.pvActions .primary')) && (await inside('#galleryText'))
    );
    await pg.evaluate(() => {
      galQuiz = [0, 1];
      galPick = 'Necessary-condition chain';
      drawGallery();
    });
    await shot('phone-quiz');
    ok('Help me choose ends with a button on a phone', await inside('.pvActions .primary'));
    await pg.evaluate(() => $('gallery').close());
    ok('simple: no errors', !errs.length, errs);
    await b.close();
  };
