// The maps and links printed in the documents must work exactly as shown.
const path = require('path'),
  { execFileSync } = require('child_process');
module.exports =
  ({ open, ok, fs, tmp, root }) =>
  async () => {
    const doc = fs.readFileSync(path.join(root, 'docs/SCHEMES.md'), 'utf8'),
      maps = doc
        .split('```')
        .filter((_, i) => i % 2)
        .map(t => t.trim()),
      links = [...doc.matchAll(/\]\((https:\S+#map=\S+)\)/g)].map(m => m[1]);
    ok('five examples, each with a link', maps.length === 5 && links.length === 5, [maps.length, links.length]);
    ok(
      'every link carries the text printed beneath it',
      links.every((l, i) => decodeURIComponent(l.split('#map=')[1]) === maps[i])
    );
    for (const [i, m] of maps.entries()) {
      const f = path.join(tmp, 'scheme-' + i + '.txt');
      fs.writeFileSync(f, m);
      let valid = true;
      try {
        execFileSync(process.execPath, [path.join(root, 'skills/argument-map/check.js'), f]);
      } catch {
        valid = false;
      }
      ok('example ' + (i + 1) + ' is a valid map', valid);
    }
    const missing = [
      'README.md',
      'AGENTS.md',
      'TASKS.md',
      'CHANGELOG.md',
      'docs/TEACHING.md',
      'docs/SCHEMES.md',
      'docs/FORMAT.md'
    ].flatMap(f =>
      [...fs.readFileSync(path.join(root, f), 'utf8').matchAll(/\]\((?!https?:|#)([^)#]+)/g)]
        .filter(m => !fs.existsSync(path.join(root, path.dirname(f), m[1])))
        .map(m => f + ' ' + m[1])
    );
    ok('no document links to a missing file', !missing.length, missing);
    const { b, pg, errs, shot, wait } = await open();
    for (const [i, l] of links.entries()) {
      await pg.evaluate(() => {
        nodes = [];
        edges = [];
        groups = [];
        prefs.guideDone = true;
        showGuide();
        render();
      });
      await pg.evaluate(
        h => {
          location.hash = h;
        },
        l.slice(l.indexOf('#'))
      );
      await wait(450);
      await shot('scheme-' + i);
      ok(
        'example ' + (i + 1) + ' opens cleanly',
        await pg.evaluate(
          () =>
            nodes.length >= 5 &&
            nodes.filter(n => n.type === 'Question').length >= 2 &&
            !nodes.map(geom).some((a, x, g) => g.some((c, y) => y > x && overlap(a, c)))
        )
      );
    }
    ok('documents: no errors', !errs.length, errs);
    await b.close();
  };
