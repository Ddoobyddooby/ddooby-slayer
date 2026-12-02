// Convert GEAR-ART-01 A icons (assets/concept-src/GEAR-ART-01/icons-A) to lossy WebP with alpha in src/assets/gear.
// Needs `cwebp` (brew install webp). Run: node scripts/convert-gear.mjs
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'assets/concept-src/GEAR-ART-01/icons-A');
const out = join(root, 'src/assets/gear');
mkdirSync(out, { recursive: true });
let before = 0;
let after = 0;
for (const f of readdirSync(src).sort()) {
  if (!/^(weapon|armor)-r[0-4]\.png$/.test(f)) continue;
  const to = join(out, f.replace('.png', '.webp'));
  execFileSync('cwebp', ['-quiet', '-q', '90', '-alpha_q', '95', '-m', '6', join(src, f), '-o', to]);
  before += statSync(join(src, f)).size;
  after += statSync(to).size;
}
console.log(`PNG ${(before / 1024).toFixed(1)} KiB -> WebP ${(after / 1024).toFixed(1)} KiB`);
