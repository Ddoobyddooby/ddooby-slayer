// Convert gear icons to lossy WebP with alpha in src/assets/gear. Needs `cwebp` (brew install webp).
//   armor:  assets/concept-src/GEAR-ART-01/icons-A/armor-r0..4.png        -> armor-r<n>.webp
//   weapon: assets/concept-src/WPN-01/icons/{sword,staff,claw}-r0..4.png  -> weapon-<family>-r<n>.webp
// Run: node scripts/convert-gear.mjs
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, statSync, unlinkSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'src/assets/gear');
mkdirSync(out, { recursive: true });

const jobs = [];
for (let r = 0; r < 5; r++) {
  jobs.push([join(root, `assets/concept-src/GEAR-ART-01/icons-A/armor-r${r}.png`), `armor-r${r}.webp`]);
  for (const fam of ['sword', 'staff', 'claw']) {
    jobs.push([join(root, `assets/concept-src/WPN-01/icons/${fam}-r${r}.png`), `weapon-${fam}-r${r}.webp`]);
  }
}
// check every input first so a missing file can't leave the folder half converted
for (const [from] of jobs) if (!existsSync(from)) throw new Error(`missing source ${from}`);

let before = 0;
let after = 0;
for (const [from, name] of jobs) {
  const to = join(out, name);
  execFileSync('cwebp', ['-quiet', '-q', '90', '-alpha_q', '95', '-m', '6', from, '-o', to]);
  before += statSync(from).size;
  after += statSync(to).size;
}
// only after every conversion succeeded: remove the retired pre-WPN-02 weapon icons (weapon-r0..r4), nothing else
for (let r = 0; r < 5; r++) {
  const old = join(out, `weapon-r${r}.webp`);
  if (existsSync(old)) unlinkSync(old);
}
console.log(`${jobs.length} icons: PNG ${(before / 1024).toFixed(1)} KiB -> WebP ${(after / 1024).toFixed(1)} KiB`);
