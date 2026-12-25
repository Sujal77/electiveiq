// Puts a content hash on every file index.html loads, so an update never mixes with a browser's saved copy.
// Run before each push: npm run stamp
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const root = new URL('../', import.meta.url), read = p => readFileSync(new URL(p, root), 'utf8');
const v = p => `${p}?v=${createHash('sha256').update(read(p)).digest('hex').slice(0, 8)}`;
export function stamped() {
  const mods = ['app', 'engine', 'taxonomy', 'importer', 'grading', 'grading-view', 'ask'].map(n => `js/${n}.js`);
  const map = `<script type="importmap">${JSON.stringify({ imports: Object.fromEntries(mods.map(m => ['./' + m, './' + v(m)])) })}</script>`;
  return read('index.html').replace(/<script type="importmap">.*?<\/script>\n?/, '')
    .replace(/(href|src)="((?:css|js|data)\/[\w.-]+)(?:\?v=\w+)?"/g, (_, a, p) => `${a}="${v(p)}"`)
    .replace(/<link rel="modulepreload"/, map + '\n<link rel="modulepreload"');
}
if (process.argv[1] === new URL(import.meta.url).pathname) writeFileSync(new URL('index.html', root), stamped());
