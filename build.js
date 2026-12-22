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
const page = read('page.html')
  .replace('{{styles}}\n', () => styles)
  .replace('{{scripts}}\n', () => scripts);

const out = path.join(__dirname, 'index.html');
if (process.argv.includes('--check')) {
  if (!fs.existsSync(out) || fs.readFileSync(out, 'utf8') !== page) {
    console.error('index.html is out of date. Run: node build.js');
    process.exit(1);
  }
  console.log('index.html is up to date.');
} else {
  fs.writeFileSync(out, page);
  console.log(`index.html written (${Math.round(Buffer.byteLength(page) / 1024)} KB).`);
}
