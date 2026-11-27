// Read-only source probe. Phaser rendering/tweens are stubs; core arithmetic is real.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const esbuild = require('esbuild');
const root = process.cwd();
function evaluate(code, extra = {}) {
  const module = { exports: {} };
  vm.runInNewContext(code, { module, exports: module.exports, require, console, ...extra });
  return module.exports;
}
const core = evaluate(esbuild.buildSync({
  stdin: { contents: ['balance', 'bignum', 'formulas', 'state', 'actions', 'dungeon'].map(n => `export * from './src/core/${n}';`).join('\n'), resolveDir: root },
  bundle: true, write: false, platform: 'node', format: 'cjs',
}).outputFiles[0].text);
const store = { state: core.newGame(), battle: {}, stats: () => core.heroStats(store.state), changed() {} };
const Phaser = { Scene: class {}, Math: { Clamp: (v, a, b) => Math.max(a, Math.min(b, v)), Between: (a, b) => (a + b) / 2, FloatBetween: (a, b) => (a + b) / 2 } };
const source = fs.readFileSync('src/scenes/BattleScene.ts', 'utf8').replace(/^import\b[\s\S]*?;\s*$/gm, '');
const { BattleScene } = evaluate(esbuild.transformSync(source, { loader: 'ts', format: 'cjs' }).code, {
  ...core, store, Phaser, themeFor: () => ({}), HERO_SWINGS: [[{}, {}, {}], [{}, {}, {}], [{}, {}, {}]],
  HEAVY_MOVES: { jump: [{}, {}, {}], thrust: [{}, {}, {}], rise: [{}, {}, {}], kick: [{}, {}, {}] },
  POSES: { hurt: {}, idle: {}, raise: {}, smash: {} },
  window: { dispatchEvent() {} }, CustomEvent: class {},
});
function object(x = 360, y = 500) {
  const o = { x, y, alpha: 1, active: true, scaleX: 1.55, scaleY: 1.55 };
  for (const n of ['Depth', 'Angle', 'Rotation', 'Tint', 'Origin', 'Visible']) o[`set${n}`] = () => o;
  o.setX = v => (o.x = v, o); o.setY = v => (o.y = v, o);
  o.setAlpha = v => (o.alpha = v, o); o.setScale = (x, y = x) => (o.scaleX = x, o.scaleY = y, o);
  o.destroy = () => { o.active = false; }; return o;
}
function scene() {
  store.state = core.newGame(); store.state.daily.keys.gem = 2; store.state.skillLevels.thunder = 1; store.state.skillLevels.slash = 1;
  const s = new BattleScene(); const timers = []; const tweens = [];
  s.time = { delayedCall: (ms, fn) => (timers.push({ ms, fn }), {}) };
  s.tweens = { add: cfg => (tweens.push(cfg), { stop() {} }), killTweensOf() {} };
  s.hero = { root: object(), facing: 1, play() {}, freeze() {}, flash() {}, setFacing(f) { this.facing = f; }, ghost() {} };
  s.game = { loop: { time: 0 } }; s.dark = object();
  s.cameras = { main: { flash() {}, shake() {} } };
  s.add = { image: (x, y) => object(x, y) };
  for (const n of ['smokePuff', 'cutLine', 'punch', 'hitstop', 'speedLines', 'glint', 'heroSquash', 'applyPalette', 'stamp', 'impactBurst', 'damageText', 'bumpCombo', 'finisher']) s[n] = () => {};
  s.sparks = s.coins = s.dust = { explode() {} };
  const enemy = (x, boss = false) => ({ root: object(x), side: x < 360 ? -1 : 1, slot: 0, scale: 1.2, color: 0, hp: core.Big.of(100000), maxHp: core.Big.of(100000), atk: core.Big.ONE, boss, dead: false, hpBar: { clear() {} }, stick: { play() {}, flash() {}, freeze() {}, destroy() {} } });
  return { s, timers, tweens, enemy };
}
const results = [];
{
  const { s } = scene(); s.makeDmgText = () => ({}); s.prewarmDmgText();
  const actualColors = ['#cfe3ff', '#d0a8ff', '#ffffff'];
  assert.ok(actualColors.every(c => !s.dmgPool.has(`skill|${c}`)));
  const unused = [...s.dmgPool].filter(([k]) => k.startsWith('skill|')).reduce((n, [, p]) => n + p.length, 0);
  assert.equal(unused, 22);
  results.push({ case: 'skill prewarm keys vs actual cast colors', actualColorsPrewarmed: 0, unusedSkillTextObjects: unused });
}
// Same-frame auto attack queues its turn; slash reads the previous facing now.
{
  const { s, timers, tweens, enemy } = scene(); const left = enemy(256); s.enemies = [left];
  s.heroAttack(left); s.castSkill('slash');
  // The zero-delay attack turns to the correct side on the next timer update.
  timers.find(t => t.ms === 0).fn(); assert.equal(s.hero.facing, -1);
  const hits = []; s.damageEnemy = e => hits.push(e);
  timers.filter(t => [60, 130, 200].includes(t.ms)).forEach(t => t.fn());
  const stars = tweens.filter(t => t.onUpdate && t.x === 780);
  assert.equal(stars.length, 3);
  for (const t of stars) for (let x = t.targets.x; x <= t.x; x += 5) { t.targets.x = x; t.onUpdate(); }
  assert.equal(hits.length, 0);
  results.push({ case: 'left target, previous facing right, same-frame normal + slash', heroFacingAfterNormal: s.hero.facing, starsMovingRight: stars.length, leftTargetHits: hits.length });
}
// Each queued normal plan conserves roll.damage * roll.hits, including overlap.
{
  let cases = 0;
  for (const aspd of [1, 2, 3]) for (const multi of [0, 1]) for (const crit of [0, 1]) {
    const { s, timers, enemy } = scene(); const e = enemy(464); s.enemies = [e];
    const h = { ...store.stats(), aspd, multiShot: multi, critRate: crit };
    const orig = store.stats; store.stats = () => h; s.rng = () => 0.5;
    let total = core.Big.ZERO; s.dashStrike = (_e, dmg) => { total = total.add(dmg); };
    s.heroAttack(e); s.heroAttack(e); timers.forEach(t => t.fn());
    const expected = h.atk.mul((crit ? h.critDmg : 1) * (multi ? 2 : 1) * 2);
    assert.ok(Math.abs(total.ratio(expected) - 1) < 1e-12); store.stats = orig; cases++;
  }
  results.push({ case: 'normal plan arithmetic, two overlapping attacks', cases, conserved: true, limit: 'dashStrike stubbed; not a Phaser timeline/DPS measurement' });
}
console.log(JSON.stringify(results, null, 2));
