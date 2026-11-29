// Convert ART-01b PNG layers (assets/concept-src/ART-01b) to lossy WebP with alpha in src/assets/bg.
// Needs `cwebp` (brew install webp). Run: node scripts/convert-bg.mjs
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'assets/concept-src/ART-01b');
const out = join(root, 'src/assets/bg');
const LAYERS = ['sky', 'far', 'mid', 'near', 'ground'];
mkdirSync(out, { recursive: true });
let before = 0;
let after = 0;
for (const f of readdirSync(src).sort()) {
  const m = /^(\w+)-(\w+)\.png$/.exec(f);
  if (!m || !LAYERS.includes(m[2])) continue; // skip *-preview.png
  const to = join(out, f.replace('.png', '.webp'));
  execFileSync('cwebp', ['-quiet', '-q', '80', '-alpha_q', '80', '-m', '6', join(src, f), '-o', to]);
  before += statSync(join(src, f)).size;
  after += statSync(to).size;
}
console.log(`PNG ${(before / 1048576).toFixed(2)} MB -> WebP ${(after / 1048576).toFixed(2)} MB`);
