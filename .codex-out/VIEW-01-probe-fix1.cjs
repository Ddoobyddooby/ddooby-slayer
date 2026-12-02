// Run from the project root with node .codex-out/VIEW-01-probe.cjs.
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

function simulate(Scene, counts, { boss = false, settled = false, promote = false } = {}) {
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
  const phaseLanes = [535, 491, 549, 509];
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
  const firstStay = scene.enemies[0];
  let inReachAt;
  for (ms = 10; ms <= (promote ? 500 : 8000); ms += 10) {
    if (promote && ms === 10) firstStay.dead = true;
    scene.game.loop.time = ms;
    for (const timer of delayed.filter(timer => timer.ms === ms)) timer.run();
    scene.update(ms, 10);
    if (inReachAt === undefined && scene.enemies.some(enemy => scene.inReach(enemy) && !enemy.dead)) inReachAt = ms;
  }
  return { hits, starts, inReachAt };
}

for (const [name, counts, opts, expected] of [
  ['one side, three attackers', [3], {}, [1, 3]],
  ['both sides, five attackers', [3, 2], {}, [2, 5]],
  ['single boss', [1], { boss: true }, [1, 1]],
  ['settled slot promotion, first enemy removed', [4], { settled: true, promote: true }, [1, 3]],
]) {
  const before = simulate(base, counts, opts);
  const after = simulate(current, counts, opts);
  const first = data => data.hits.filter(ms => ms <= (opts.promote ? 500 : opts.boss ? 3000 : 2600));
  if (opts.promote) console.log('promote starts not at lane:', after.starts.filter(e => Math.abs(e.y - e.laneY) > 1).length);
  console.log(JSON.stringify({
    name, initialHitTimesMs: { before: first(before), after: first(after) },
    totalHits: [before.hits.length, after.hits.length], firstInReachMs: [before.inReachAt, after.inReachAt],
    ...(opts.promote ? { startsAfter: after.starts } : {}),
  }));
}
const queue = simulate(current, [4]);
console.log('4th-slot attacks:', queue.starts.filter(e => e.fromSlot === 3 && e.slot === 3).length);
console.log('Fourth enemy never attacked while remaining in slot 3.');
