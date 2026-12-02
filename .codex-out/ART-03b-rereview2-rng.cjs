// Run from the project root with node .codex-out/ART-03b-rereview2-rng.cjs.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const vm = require('node:vm');
const { transformSync } = require('esbuild');

const file = 'src/scenes/BattleScene.ts';
const baseline = execFileSync('git', ['show', `46ddcf9:${file}`], { encoding: 'utf8' });
const current = fs.readFileSync(file, 'utf8');
const combatRefs = source => source.split('\n')
  .filter(line => !line.trim().startsWith('//') && /this\.rng\b/.test(line))
  .map(line => line.trim());
assert.deepEqual(combatRefs(current), combatRefs(baseline));

const sceneDiff = execFileSync('git', ['diff', '46ddcf9', '--', 'src/scenes'], { encoding: 'utf8' });
const newSharedRng = sceneDiff.split('\n').filter(line => /^\+(?!\+)(?!\s*\/\/)/.test(line))
  .filter(line => /\bMath\.random\b|Phaser\.Math\.(?:Between|FloatBetween|RND|Random\w*)\b/.test(line));
assert.deepEqual(newSharedRng, []);

const source = current.replace(/^import\b[\s\S]*?;\s*$/gm, '');
const code = transformSync(source, { loader: 'ts', format: 'cjs' }).code;
function run(effectCalls) {
  let used = 0;
  const sequence = [0.1, 0.2, 0.3];
  const math = Object.create(Math);
  math.random = () => sequence[used++ % sequence.length];
  const module = { exports: {} };
  vm.runInNewContext(code, {
    module, exports: module.exports, Math: math,
    Phaser: { Scene: class {} }, Big: { ONE: 1 }, placeFor: () => ({}),
  });
  const scene = new module.exports.BattleScene();
  const first = scene.rng();
  const varied = new Set();
  for (let i = 0; i < effectCalls; i++) {
    const value = scene.fxRand();
    assert.ok(value >= 0 && value < 1);
    varied.add(value);
  }
  const combat = [first, scene.rng()];
  assert.equal(used, 2);
  assert.deepEqual(combat, [0.1, 0.2]);
  return { effectCalls, combat, globalRandomCalls: used, distinctFx: varied.size };
}
const stats = [run(0), run(1), run(10000)];
assert.ok(stats[2].distinctFx > 100);
console.log(JSON.stringify({ combatRefs: combatRefs(current).length, newSharedRng, stats }));

