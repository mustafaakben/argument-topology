// Bringing text in must be easy to find: from the File menu, with one key, or by pasting on the canvas.
const path = require('path');
module.exports =
  ({ open, ok, fs, root }) =>
  async () => {
    const mill = fs.readFileSync(path.join(root, 'examples/on-silencing-opinion.txt'), 'utf8');
    const { b, pg, errs, shot, wait } = await open();
    const paste = async (text, sel = '#canvas') => {
      await pg.evaluate(
        (t, s) => {
          const d = new DataTransfer();
          d.setData('text/plain', t);
          document
            .querySelector(s)
            .dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true }));
        },
        text,
        sel
      );
      await wait(250);
    };
    const state = () =>
      pg.evaluate(() => ({ n: nodes.length, title: $('name').value, asks: $('askDialog').open, dialog: $('textDialog').open }));
    const items = () => pg.evaluate(() => [...menu.querySelectorAll('button')].map(x => x.firstChild.textContent));
    const pick = label =>
      pg.evaluate(l => [...menu.querySelectorAll('button')].find(x => x.textContent.startsWith(l)).click(), label);

    await pg.click('#file');
    await wait(100);
    await shot('import-file-menu');
    let m = await items();
    ok('File is short, with Import text near the top', m.length <= 8 && m[1] === 'Import text…', m);
    await pick('Export');
    await wait(80);
    await shot('import-export-menu');
    ok('Export holds pictures, print and text', (await items()).length === 5, await items());
    await pick('‹ Back');
    await pick('Import text');
    await wait(150);
    await shot('import-empty');
    ok(
      'Import text opens ready to paste',
      await pg.evaluate(
        () =>
          $('textDialog').open &&
          document.activeElement === $('textInput') &&
          $('textInput').value === '' &&
          $('textMake').disabled
      )
    );
    await pg.evaluate(t => {
      $('textInput').value = t;
      previewText();
    }, mill);
    await shot('import-filled');
    await pg.click('#textMake');
    await wait(300);
    let s = await state();
    ok('the text becomes the map', s.n === 8 && s.title === 'On silencing opinion', s);

    await paste('```\nConclusion: Second\n  because: Yes\n```');
    s = await state();
    ok('pasting on the canvas asks before replacing', s.asks && s.n === 8, s);
    await pg.click('#askOk');
    await wait(300);
    s = await state();
    ok('code marks around a map are ignored', s.n === 2 && s.title === 'Second', s);
    await pg.evaluate(() => {
      nodes = [];
      edges = [];
      groups = [];
      render();
    });
    await paste(mill);
    s = await state();
    ok('pasting on an empty canvas draws the map at once', s.n === 8 && !s.asks, s);
    await paste('A plain first sentence.\nAnd a second one.');
    s = await state();
    ok('ordinary writing opens Import text instead of changing the map', s.dialog && s.n === 8, s);
    await pg.evaluate(() => $('textDialog').close());
    await paste('just a word');
    s = await state();
    ok('a stray word does nothing', s.n === 8 && !s.dialog && !s.asks, s);
    await pg.evaluate(() => canvas.focus());
    await pg.keyboard.press('i');
    await wait(100);
    ok('I opens Import text', await pg.evaluate(() => $('textDialog').open && $('textInput').value === ''));
    await pg.evaluate(() => $('textDialog').close());

    await pg.click('#more');
    await wait(100);
    await shot('import-more-menu');
    m = await items();
    ok(
      'Puzzle, Compare and AI moved to the ••• menu',
      ['Turn into a puzzle…', 'Compare with another map…', 'AI assistant ›'].every(x => m.includes(x)),
      m
    );
    await pg.keyboard.press('Escape');
    await pg.click('#templates');
    await wait(200);
    await shot('import-templates');
    await pg.click('#gallerySave');
    await wait(150);
    ok('a map is saved as a template from Templates', await pg.evaluate(() => $('mineDialog').open && !$('gallery').open));
    ok('import: no errors', !errs.length, errs);
    await b.close();
  };
