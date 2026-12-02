// Run from the project root. Pass --sweep to compare 2,100 single-death scenarios.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const vm = require('node:vm');
const esbuild = require('esbuild');

function evaluate(code, bindings = {}) {
  const module = { exports: {} };
  vm.runInNewContext(code, { module, exports: module.exports, require, ...bindings });
  return module.exports;
}

const core = evaluate(esbuild.buildSync({
  stdin: {
    contents: ['balance', 'bignum', 'formulas', 'state', 'actions', 'dungeon']
      .map(name => `export * from './src/core/${name}';`).join('\n'),
    resolveDir: process.cwd(),
  },
  bundle: true, write: false, platform: 'node', format: 'cjs',
}).outputFiles[0].text);

const store = { state: core.newGame(), stats: () => core.heroStats(store.state), changed() {} };
const bindings = {
  ...core, store, Phaser: { Scene: class {} },
  POSES: {}, window: { dispatchEvent() {} }, CustomEvent: class {},
  tickPassive: () => core.Big.ZERO, rollDaily() {}, bossReady: () => false, placeFor: () => ({}),
};

function load(source) {
  const body = source.replace(/^import\b[\s\S]*?;\s*$/gm, '');
  return evaluate(esbuild.transformSync(body, { loader: 'ts', format: 'cjs' }).code, bindings).BattleScene;
}

const base = load(execFileSync('git', ['show', '436f988:src/scenes/BattleScene.ts'], { encoding: 'utf8' }));
const current = load(fs.readFileSync('src/scenes/BattleScene.ts', 'utf8'));

function simulate(Scene, counts, { boss = false, settled = false, promote = false, kills = [] } = {}) {
  const scene = new Scene();
  let ms = 0;
  const hits = [];
  const delayed = [];
  const starts = [];
  const root = (x, y) => ({
    x, y, active: true, depth: 10,
    setDepth(value) { this.depth = value; return this; },
    setPosition() { return this; },
  });
  const phaseLanes = Scene === current ? [501, 467, 505, 483] : [500, 500, 500, 500];
  scene.heroHp = store.stats().maxHp;
  scene.hero = { root: root(360, 515), setFacing() {}, update() {}, flash() {}, busy: true };
  scene.game = { loop: { time: 0 } };
  scene.cameras = { main: { shake() {} } };
  scene.tweens = { add() {}, isTweening() { return false; } };
  scene.time = { delayedCall(delay, run) { delayed.push({ ms: ms + delay, run }); } };
  scene.backdrop = { scroll() {} };
  scene.rageAura = root(360, 515);
  scene.publish = () => {};
  scene.damageText = () => hits.push(ms);
  scene.attackCd = Infinity;
  scene.rng = () => 0.5;
  if (promote) scene.sideTimer = { 1: 0.001, [-1]: 0.001 };
  scene.onHeroDeath = () => { throw new Error('Fixture unexpectedly killed the hero'); };
  const attack = scene.enemyAttack.bind(scene);
  scene.enemyAttack = enemy => {
    starts.push({ ms, side: enemy.side, fromSlot: enemy.fromSlot, slot: enemy.slot, y: enemy.root.y, laneY: enemy.laneY });
    attack(enemy);
  };
  scene.enemies = counts.flatMap((count, index) => {
    const side = index === 0 ? 1 : -1;
    return Array.from({ length: count }, (_, slot) => {
      const enemy = {
        side, slot, fromSlot: slot, boss, dead: false, atk: core.Big.of(0.01),
        laneY: phaseLanes[slot], attackTimer: (boss ? 1.8 : 1.4) * 0.9, lockUntil: 0, lastAtk: 0,
        root: root(360 + side * (420 + slot * 60), phaseLanes[slot]),
        stick: { play() {}, update() {} },
      };
      if (settled) enemy.root.x = scene.stopX(enemy);
      if (promote && slot > 0) enemy.attackTimer = slot === 3 ? -0.5 : 0.001;
      return enemy;
    });
  });
  const initial = scene.enemies.slice();
  const firstStay = scene.enemies[0];
  let inReachAt;
  for (ms = 10; ms <= (promote ? 500 : 8000); ms += 10) {
    if (promote && ms === 10) firstStay.dead = true;
    for (const [at, index] of kills) if (ms === at) initial[index].dead = true;
    scene.game.loop.time = ms;
    for (const timer of delayed.filter(timer => timer.ms === ms)) timer.run();
    scene.update(ms, 10);
    if (inReachAt === undefined && scene.enemies.some(enemy => scene.inReach(enemy) && !enemy.dead)) inReachAt = ms;
  }
  return { hits, starts, inReachAt };
}

function hitCounts(data, cutoff = 2600) {
  return [data.hits.filter(ms => ms <= cutoff).length, data.hits.length];
}
function peak200ms(data) {
  return Math.max(0, ...data.hits.map(start => data.hits.filter(ms => ms >= start && ms < start + 200).length));
}
for (const [counts, opts] of [[[3], {}], [[3, 2], {}], [[1], { boss: true }]]) {
  const before = simulate(base, counts, opts);
  const after = simulate(current, counts, opts);
  const cutoff = opts.boss ? 3000 : 2600;
  assert.deepEqual(hitCounts(after, cutoff), hitCounts(before, cutoff));
  assert.equal(peak200ms(after), peak200ms(before));
  console.log({ counts, boss: !!opts.boss, hits: hitCounts(after, cutoff), peak200ms: peak200ms(after) });
}

const cycle = simulate(current, [4], { settled: true });
assert.deepEqual(cycle.starts.slice(0, 4).map(e => e.fromSlot), [0, 1, 2, 0]);
assert.ok(cycle.starts.every(e => e.fromSlot !== 3));
const promotion = simulate(current, [4], { settled: true, promote: true });
assert.equal(promotion.starts[0].fromSlot, 3);
assert.ok(promotion.starts.every(e => Math.abs(e.y - e.laneY) < 2));
const interrupted = simulate(current, [3], { kills: [[2300, 0]] });
assert.equal(interrupted.starts[0].ms, 2170);
assert.ok(!interrupted.hits.includes(2350)); // cancelled during its real 180 ms windup
console.log({ rotation: cycle.starts.slice(0, 4).map(e => e.fromSlot), promotion: promotion.starts, interruptedHitTimes: interrupted.hits });

const phase = new current();
phase.game = { loop: { time: 1000 } };
phase.rng = () => 0.5;
const phaseStarts = [];
phase.enemyAttack = enemy => phaseStarts.push(enemy.side);
const right = { side: 1, slot: 0, laneY: 501, root: { x: 450, y: 501 }, lastAtk: 0 };
const left = { side: -1, slot: 0, laneY: 501, root: { x: 270, y: 501 }, lastAtk: 0 };
phase.sideTimer = { 1: 0.005, [-1]: 0.005 };
right.root.y = 490;
phase.enemyTurns([right, left], 0.01);
assert.equal(phase.sideTimer[1], 0.005);
assert.deepEqual(phaseStarts, [-1]);
right.root.y = right.laneY;
phase.enemyTurns([right, left], 0.01);
assert.deepEqual(phaseStarts, [-1, 1]);
assert.equal(phase.sideTimer[1], 2.8);
phase.enemyTurns([left], 0.01);
assert.ok(Number.isNaN(phase.sideTimer[1]));
phase.enemyTurns([right, left], 0.01);
assert.ok(Math.abs(phase.sideTimer[1] - 1.25) < 1e-12);
assert.deepEqual(phaseStarts, [-1, 1]);
console.log('Held an unavailable side timer, resumed at arrival, and rearmed after the side emptied.');

if (process.argv.includes('--sweep')) {
  let checked = 0;
  for (const counts of [[3, 2], [4, 1], [3], [2]]) {
    for (let ms = 500; ms < 7500; ms += 50) {
      for (let i = 0; i < counts.reduce((sum, n) => sum + n, 0); i++) {
        const opts = { kills: [[ms, i]] };
        const before = hitCounts(simulate(base, counts, opts));
        const after = hitCounts(simulate(current, counts, opts));
        assert.ok(before.every((n, j) => Math.abs(after[j] - n) <= 1), JSON.stringify({ counts, opts, before, after }));
        checked++;
      }
    }
  }
  console.log({ singleDeathScenarios: checked, hitCountDifferenceWithinOne: true });
}
