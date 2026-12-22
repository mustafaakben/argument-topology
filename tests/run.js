// Opens index.html in Chrome and works through every file in tests/scenarios.
// Run all: npm test      Run some: node tests/run.js text share
// Screenshots go to tests/.output so you can look at what was tested.
const fs = require('fs'),
  path = require('path'),
  { pathToFileURL } = require('url'),
  puppeteer = require('puppeteer-core');
const root = path.join(__dirname, '..'),
  tmp = path.join(__dirname, '.output'),
  dir = path.join(__dirname, 'scenarios');
fs.mkdirSync(tmp, { recursive: true });

const results = [],
  browsers = new Set();
const ok = (name, passed, detail = '') => results.push({ name, passed: !!passed, detail });
const wait = ms => new Promise(r => setTimeout(r, ms));

async function open({ w = 1366, h = 768, offline = false, keep, storage } = {}) {
  const b =
    keep ||
    (await puppeteer.launch({
      ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }),
      headless: true,
      args: ['--allow-file-access-from-files']
    }));
  browsers.add(b);
  const pg = await b.newPage(),
    errs = [],
    reqs = [];
  await pg.setViewport({ width: w, height: h });
  pg.on('pageerror', e => errs.push(e.message));
  pg.on('console', m => {
    if (m.type() === 'error') errs.push(m.text());
  });
  pg.on('request', r => {
    if (/^https?:/.test(r.url())) reqs.push(r.url());
  });
  if (offline) await pg.setOfflineMode(true);
  if (storage)
    await pg.evaluateOnNewDocument(s => {
      for (const [k, v] of Object.entries(s)) if (localStorage.getItem(k) === null) localStorage.setItem(k, v);
    }, storage);
  await pg.goto(pathToFileURL(path.join(root, 'index.html')).href);
  await wait(500);
  const shot = async name => {
    if (await pg.evaluate(() => !['x', 'y', 'z'].every(k => Number.isFinite(view[k]))))
      errs.push('The view is not a number at ' + name);
    return pg.screenshot({ path: path.join(tmp, name + '.png') });
  };
  return { b, pg, errs, reqs, shot, wait };
}

(async () => {
  const only = process.argv.slice(2),
    jobs = fs
      .readdirSync(dir)
      .map(f => path.basename(f, '.js'))
      .filter(n => !only.length || only.includes(n));
  const count = jobs.length;
  const worker = async () => {
    for (let name; (name = jobs.shift());) {
      let timer;
      const late = new Promise((_, no) => {
        timer = setTimeout(() => no(Error('took too long')), 45000);
      });
      await Promise.race([require(path.join(dir, name))({ open, ok, fs, tmp, root })(), late]).catch(e =>
        ok(name + ' finished', false, e.message)
      );
      clearTimeout(timer);
    }
  };
  // A few browsers at a time keeps the computer usable. For more speed: LANES=8 npm test
  const lanes = Number(process.env.LANES) || 3;
  await Promise.all(Array.from({ length: lanes }, worker));
  await Promise.all([...browsers].map(b => b.close().catch(() => {})));
  const failed = results.filter(r => !r.passed);
  for (const r of failed) console.log('FAIL ' + r.name, JSON.stringify(r.detail));
  console.log(`${results.length - failed.length} of ${results.length} checks passed in ${count} scenarios.`);
  process.exit(failed.length ? 1 : 0);
})();
