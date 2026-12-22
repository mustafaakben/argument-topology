// Joins the parts in src/ into one standalone page: index.html
// Run: node build.js          (add --check to only confirm index.html is up to date)
const fs = require('fs'),
  path = require('path');
const src = f => path.join(__dirname, 'src', f),
  read = f => fs.readFileSync(src(f), 'utf8').replace(/\r\n/g, '\n');

// Order matters: later parts build on earlier ones.
const STYLES = ['font', 'base', 'toolbar', 'features'];
const SCRIPTS = [
  'core',
  'routes',
  'notes',
  'layout',
  'links',
  'selection',
  'find',
  'image',
  'settings',
  'view',
  'versions',
  'templates',
  'map-file',
  'present',
  'hints',
  'arguments',
  'start',
  'dialogs',
  'check',
  'gaps',
  'share',
  'format',
  'text',
  'what-if',
  'reading',
  'depth',
  'two-sides',
  'compare',
  'gallery',
  'examples',
  'preview',
  'choose',
  'writer',
  'stretch',
  'reshape',
  'my-templates',
  'puzzle',
  'boot'
];

const styles = STYLES.map(n => read(`css/${n}.css`))
  .join('')
  .replace('{{inter.woff2}}', () => fs.readFileSync(src('css/inter.woff2')).toString('base64'));
const scripts = SCRIPTS.map(n => read(`js/${n}.js`)).join('');
// The logo takes its colour from the page, so it works in light and dark.
const asset = f => fs.readFileSync(path.join(__dirname, 'assets', f), 'utf8').trim();
const logo = asset('logo.svg')
  .replace(/ (xmlns|color)="[^"]*"/g, '')
  .replace('<svg', '<svg class="logo" aria-hidden="true"');
const page = read('page.html')
  .replace('{{styles}}\n', () => styles)
  .replace('{{version}}', () => require('./package.json').version)
  .replace('{{icon}}', () => encodeURIComponent(asset('icon.svg')))
  .replaceAll('{{logo}}', () => logo)
  .replace('{{scripts}}\n', () => scripts);

// The skill's checker carries a copy of the format rules, so its folder works on its own.
const checker =
  '// Built by build.js from src/js/format.js and src/skill/check.js. Edit those instead.\n' +
  read('js/format.js') +
  '\n' +
  read('skill/check.js');
const outputs = { 'index.html': page, 'skills/argument-map/check.js': checker };

for (const [name, text] of Object.entries(outputs)) {
  const out = path.join(__dirname, name);
  if (process.argv.includes('--check')) {
    if (!fs.existsSync(out) || fs.readFileSync(out, 'utf8') !== text) {
      console.error(name + ' is out of date. Run: node build.js');
      process.exit(1);
    }
    console.log(name + ' is up to date.');
  } else {
    fs.writeFileSync(out, text);
    console.log(`${name} written (${Math.round(Buffer.byteLength(text) / 1024)} KB).`);
  }
}
