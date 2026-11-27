// Real installed Phaser TweenManager; stub display objects (no renderer/browser).
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const esbuild = require('esbuild');
const TweenManager = require('../node_modules/phaser/src/tweens/TweenManager');
const EventEmitter = require('eventemitter3');
function load(path) {
  const module = { exports: {} };
  const source = fs.readFileSync(path, 'utf8').replace(/^import\b[\s\S]*?;\s*$/gm, '');
  vm.runInNewContext(esbuild.transformSync(source, { loader: 'ts', format: 'cjs' }).code,
    { module, exports: module.exports, console });
  return module.exports;
}
const { FxPool } = load('src/scenes/fxPool.ts');
const { Stickman } = load('src/scenes/stickman.ts');
function scene() {
  const s = { sys: { events: new EventEmitter() }, objects: [] };
  const obj = (x = 0, y = 0, key) => {
    const o = { scene: s, active: true, visible: true, x, y, scaleX: 1, scaleY: 1, angle: 0, alpha: 1, depth: 0, tint: 0xffffff, texture: { key } };
    o.setPosition = (x, y) => (Object.assign(o, { x, y }), o);
    o.setScale = (scaleX, scaleY = scaleX) => (Object.assign(o, { scaleX, scaleY }), o);
    for (const [method, field] of [['Angle', 'angle'], ['Alpha', 'alpha'], ['Depth', 'depth'], ['Visible', 'visible'], ['Active', 'active'], ['Tint', 'tint']]) o['set' + method] = v => (o[field] = v, o);
    o.clearTint = () => (o.tint = 0xffffff, o);
    o.clear = () => o;
    o.destroy = () => { o.scene = undefined; o.active = false; o.isDestroyed = true; };
    s.objects.push(o); return o;
  };
  s.add = { image: obj, graphics: () => obj(), container: (x, y, children) => Object.assign(obj(x, y), { children }) };
  s.tweens = new TweenManager(s);
  s.tweens.getDelta = () => 10;
  s.advance = ms => { for (let n = 0; n < ms; n += 10) s.tweens.step(true); };
  return s;
}
const results = [];
{
  const baseline = require('node:child_process').execFileSync('git', ['show', '359ef65:src/scenes/BattleScene.ts'], { encoding: 'utf8' });
  const current = fs.readFileSync('src/scenes/BattleScene.ts', 'utf8');
  const reverted = current.replace(/^import \{ FxPool \} from .*;\n/m, '')
    .replace(/^  \/\*\* Reused effect images .*\n  private fx!: FxPool;\n/m, '')
    .replace(/^    this.fx = new FxPool\(this\);\n/m, '')
    .replace(/this\.fx\.release\((\w+)\)/g, '$1.destroy()')
    .replace(/this\.fx\b/g, 'this.add').replace(/\.acquire\(/g, '.image(');
  const normalize = s => esbuild.transformSync(s, { loader: 'ts', format: 'esm', minifyWhitespace: true }).code;
  assert.equal(normalize(reverted), normalize(baseline));
  results.push({ case: 'BattleScene pooled calls reversed in memory vs baseline', normalizedSourceIdentical: true });
}
for (const scale of [1, 0.08]) {
  const s = scene(); const p = new FxPool(s); s.tweens.timeScale = scale;
  let completions = 0;
  const a = p.acquire(1, 2, 'shuriken');
  s.tweens.add({ targets: a, angle: 1440, duration: 520 });
  s.tweens.add({ targets: a, x: 780, duration: 520, onComplete: () => { completions++; p.release(a); } });
  s.advance(Math.ceil(600 / scale));
  assert.equal(completions, 1); assert.equal(a.active, false);
  p.release(a); assert.equal(p.free.get('shuriken').length, 1);
  a.setScale(2, 0.5).setAngle(77).setTint(123).setAlpha(0.1).setDepth(99);
  const b = p.acquire(10, 20, 'shuriken'); assert.equal(a, b);
  assert.deepEqual([b.x, b.y, b.scaleX, b.scaleY, b.angle, b.alpha, b.tint, b.depth, b.visible, b.active], [10, 20, 1, 1, 0, 1, 0xffffff, 0, true, true]);
  s.advance(1000);
  assert.equal(b.x, 10); assert.equal(b.angle, 0); assert.equal(b.visible, true);
  p.release(b); b.destroy();
  assert.notEqual(p.acquire(0, 0, 'shuriken'), b);
  results.push({ case: 'dual tween completion, duplicate return, reset, stale tween, destroyed free object', timeScale: scale, passed: true });
}
{
  const s = scene(); const p = new FxPool(s);
  for (let cycle = 0; cycle < 100; cycle++) {
    const images = Array.from({ length: 40 }, () => p.acquire(0, 0, 'streak'));
    for (const img of images) s.tweens.add({ targets: img, alpha: 0, duration: 190, onComplete: () => p.release(img) });
    s.advance(250);
    assert.equal(p.live.size, 0); assert.equal(p.free.get('streak').length, 40);
  }
  assert.equal(s.objects.length, 40);
  results.push({ case: '100 synthetic bursts of 40 images', allocated: s.objects.length, liveAfterCompletion: p.live.size });
}
{
  const s = scene(); const a = Object.create(Stickman.prototype); const b = Object.create(Stickman.prototype);
  a.root = { x: 10, y: 20, scaleX: 2, scaleY: 0.5, depth: 12 };
  b.root = { x: 30, y: 40, scaleX: 0.8, scaleY: 1.1, depth: 8 };
  a.draw = (g, color) => { g.color = color; }; b.draw = a.draw;
  for (let i = 0; i < 17; i++) a.ghost(s, 123, 0.45, 200);
  assert.equal(s.objects.length, 32); // 16 Graphics + 16 Containers
  b.ghost(s, 456, 0.6, 300); // scene-shared ring; another rig overwrites all caller state
  const c = s.objects.filter(o => o.children)[1];
  assert.deepEqual([c.x, c.y, c.scaleX, c.scaleY, c.depth, c.alpha, c.children[0].color], [30, 40, 0.8, 1.1, 7, 0.6, 456]);
  s.advance(250); assert.equal(c.visible, true); // canceled old 200ms fade did not hide the new ghost
  s.advance(100); assert.equal(c.visible, false);
  for (let i = 0; i < 100; i++) a.ghost(s, 999);
  assert.equal(s.objects.length, 32);
  for (const o of s.objects) o.destroy(); s.tweens.killAll();
  a.ghost(s, 111); assert.equal(s.objects.length, 34); // restart on same scene replaces a destroyed slot
  const other = scene(); a.ghost(other, 222); assert.equal(other.objects.length, 2);
  results.push({ case: 'ghost ring overflow, two rigs, old fade cancellation, restart, scene isolation', ringCapacity: 16, passed: true });
}
console.log(JSON.stringify(results, null, 2));
