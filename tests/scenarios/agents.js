// What an agent hands over must open in the app, and must never replace work without asking.
const path = require('path'),
  { execFileSync } = require('child_process');
module.exports =
  ({ open, ok, fs, tmp, root }) =>
  async () => {
    const tool = path.join(root, 'skills/argument-map/check.js');
    const check = (name, text) => {
      const f = path.join(tmp, name + '.txt');
      fs.writeFileSync(f, text);
      try {
        return { code: 0, out: execFileSync(process.execPath, [tool, f], { encoding: 'utf8' }), f };
      } catch (e) {
        return { code: e.status, out: e.stdout, f };
      }
    };
    const example = fs.readFileSync(path.join(root, 'skills/argument-map/SKILL.md'), 'utf8').split('```')[1];
    const good = check('skill-example', example);
    ok('the example in the skill is valid', good.code === 0 && /^Valid: 7 notes, 6 links/.test(good.out), good);
    const bad = check('bad', 'Claim: A\n    because: B\n  reason: C\n  but:\n   evidence: Q (see above)\n  because: B\n');
    for (const [what, words] of Object.entries({
      'unknown word': '"reason:" is not a word',
      'empty idea': 'no idea after it',
      'bad indent': 'Line 3: the indent',
      'loose see above': 'Line 5: "(see above)"',
      'repeated words': 'same words as line 2'
    }))
      ok('checker finds: ' + what, bad.code === 1 && bad.out.includes(words), bad.out);
    ok('checker gives no link for a broken map', !bad.out.includes('#map='));
    const fine = check(
      'fine',
      '# T\n\nConclusion: It works: "100%" & more (really)\n  because: See https://example.org/a#b\n    evidence: Café 日本\n'
    );
    ok('ordinary punctuation is fine', fine.code === 0 && !fine.out.includes('Fix:'), fine.out);
    ok(
      'checker names an unanswered objection',
      check('open', 'Conclusion: A\n  but: B').out.includes('No direct reply to this objection: "B"')
    );
    ok('a limit needs no reply', !check('limit', 'Conclusion: A\n  however: B').out.includes('No direct reply'));
    ok(
      'a long map is given as a file',
      check(
        'long',
        'Conclusion: A\n' +
          Array.from({ length: 200 }, (_, i) => '  because: Reason number ' + i + ' with several words').join('\n')
      ).out.includes('Too long for a link')
    );

    const { b, pg, errs, shot, wait } = await open();
    const hash = out => out.match(/#map=\S+/)[0],
      base = await pg.evaluate(() => location.href.split('#')[0]);
    await pg.evaluate(h => {
      location.hash = h;
    }, hash(good.out));
    await wait(300);
    await shot('link-asks');
    const mine = await pg.evaluate(() => ({ asks: $('askDialog').open, n: nodes.length, hash: location.hash }));
    ok('a link asks before replacing work', mine.asks && mine.n === 4 && !mine.hash, mine);
    await pg.click('#askOk');
    await wait(400);
    await shot('link-open');
    ok(
      'the link opens the map',
      await pg.evaluate(() => nodes.length === 7 && $('name').value === 'Later school start' && versions.length === 1)
    );
    const c = await b.createBrowserContext(),
      q = await c.newPage();
    await q.goto(base + hash(fine.out));
    await wait(400);
    const s = await q.evaluate(() => ({ asks: $('askDialog').open, t: nodes.map(n => n.text) }));
    ok(
      'a first visit goes straight to the map, every character intact',
      !s.asks && s.t.join('|') === 'It works: "100%" & more (really)|See https://example.org/a#b|Café 日本',
      s
    );
    await q.reload();
    await wait(300);
    ok('a linked map is saved', await q.evaluate(() => nodes.length === 3 && !$('askDialog').open));
    await q.goto('about:blank');
    await q.goto(base + '#map=%E0%A4%A');
    await wait(300);
    ok(
      'a broken link explains itself and keeps the map',
      await q.evaluate(() => $('askDialog').open && /no map/.test($('askTitle').textContent) && nodes.length === 3)
    );
    await q.click('#askOk');
    await (await q.$('#openInput')).uploadFile(good.f);
    await wait(300);
    await q.click('#askOk');
    await wait(300);
    ok('a text file opens', await q.evaluate(() => nodes.length === 7));
    ok('agents: no errors', !errs.length, errs);
    await b.close();
  };
