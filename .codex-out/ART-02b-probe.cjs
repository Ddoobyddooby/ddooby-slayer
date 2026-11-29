// Source-level contract/draw probe: actual old/new methods, recording Graphics stub.
const fs = require('node:fs');
const vm = require('node:vm');
const cp = require('node:child_process');
const esbuild = require('esbuild');
const assert = require('node:assert/strict');
const fixedMath = Object.create(Math); fixedMath.random = () => 0.5;
const Phaser = { Math: { Vector2: class { constructor(x, y) { this.x = x; this.y = y; } }, Clamp: (x, a, b) => Math.max(a, Math.min(b, x)) }, Display: { Color: { ValueToColor: color => ({ darken: () => ({ color: color & 0xdddddd }) }) } } };
function load(source, extra = {}) {
  const module = { exports: {} };
  const body = source.replace(/^import\b[\s\S]*?;\s*$/gm, '');
  vm.runInNewContext(esbuild.transformSync(body, { loader: 'ts', format: 'cjs' }).code, { module, exports: module.exports, Phaser, Math: fixedMath, ...extra });
  return module.exports;
}
const rag = load(fs.readFileSync('src/scenes/ragdoll.ts', 'utf8'));
const ragOld = load(cp.execFileSync('git', ['show', '20bb0a7:src/scenes/ragdoll.ts'], { encoding: 'utf8' }));
const cur = load(fs.readFileSync('src/scenes/stickman.ts', 'utf8'), { backTone: rag.backTone });
const old = load(cp.execFileSync('git', ['show', '20bb0a7:src/scenes/stickman.ts'], { encoding: 'utf8' }));
const plain = x => JSON.parse(JSON.stringify(x));
function scene() {
  const objects = [];
  function obj(x = 0, y = 0) {
    const target = { x, y, scaleX: 1, scaleY: 1, depth: 0, angle: 0, alpha: 1, active: true, logs: [] };
    let o;
    target.add = items => { for (const child of Array.isArray(items) ? items : [items]) child.parent = o; return o; };
    target.clear = () => { target.logs = []; return o; };
    target.setScale = (x, y = x) => { target.scaleX = x; target.scaleY = y; return o; };
    target.destroy = () => { target.active = false; };
    target.getWorldTransformMatrix = () => ({ getX: (x, y) => (target.parent?.x ?? 0) + (target.x + x) * (target.parent?.scaleX ?? 1), getY: (x, y) => (target.parent?.y ?? 0) + (target.y + y) * (target.parent?.scaleY ?? 1) });
    o = new Proxy(target, { get(t, k) {
      if (k in t) return t[k];
      if (String(k).startsWith('set')) return v => { t[String(k).slice(3).toLowerCase()] = v; return o; };
      return (...args) => { t.logs.push([k, ...args]); return o; };
    } });
    objects.push(o); return o;
  }
  return { objects, add: { container: (x, y, children = []) => obj(x, y).add(children), image: obj, graphics: () => obj() }, tweens: { add() {}, killTweensOf() {} } };
}
function colors(g) { return [...new Set(g.logs.filter(x => x[0] === 'fillStyle' || x[0] === 'lineStyle').map(x => x[x[0] === 'fillStyle' ? 1 : 2]))]; }
const style = (head, weapon) => ({ color: 0x182236, head, weapon, facing: 1, thickness: 5, glow: 0xeaf6ff });
const results = [];
const poses = [...Object.values(old.POSES), ...old.HERO_SWINGS.flat(), ...Object.values(old.HEAVY_MOVES).flat()];
{
  let cases = 0;
  for (const facing of [1, -1]) for (const p of poses) {
    const a = new old.Stickman(scene(), 100, 500, { ...style('hood', 'sword'), facing });
    const b = new cur.Stickman(scene(), 100, 500, { ...style('hood', 'sword'), facing });
    a.cur = b.cur = p; a.draw(); b.draw(); a.root.setScale(1.55); b.root.setScale(1.55);
    assert.deepEqual(plain(a.joints(p)), plain(b.joints(p)));
    assert.deepEqual(plain(a.weaponTip()), plain(b.weaponTip()));
    assert.deepEqual(plain(a.ragdollSnapshot().points), plain(b.ragdollSnapshot().points));
    assert.ok(Math.abs(b.ragdollSnapshot().thickness / a.ragdollSnapshot().thickness - 1.45) < 1e-12);
    assert.ok(Math.abs(b.ragdollSnapshot().headR / a.ragdollSnapshot().headR - 12.5 / 11) < 1e-12);
    cases++;
  }
  results.push({ case: 'joints, weaponTip, snapshot points old/new equality', poseFacingCases: cases, passed: true });
}
{
  const a = new old.Stickman(scene(), 0, 0, style('hood', 'sword'));
  const b = new cur.Stickman(scene(), 0, 0, style('hood', 'sword'));
  for (const rig of [a, b]) rig.play([[old.HERO_SWINGS[0][0], 80], [old.HERO_SWINGS[0][1], 60]], { trail: true });
  for (const dt of [16, 32, 40, 60, 80, 160]) { a.update(dt); b.update(dt); assert.deepEqual(plain(a.cur), plain(b.cur)); assert.equal(a.busy, b.busy); }
  a.freeze(80); b.freeze(80); a.update(16); b.update(16); assert.equal(a.frozen, b.frozen); assert.deepEqual(plain(a.cur), plain(b.cur));
  results.push({ case: 'play/update/busy/freeze', passed: true });
}
const counts = [];
for (const [head, weapon] of [['hood', 'sword'], ['jingasa', 'spear'], ['mask', 'kunai'], ['kabuto', 'katana'], ['horns', 'kanabo']]) {
  const s = scene(); const b = new cur.Stickman(s, 0, 0, style(head, weapon));
  const a = new old.Stickman(scene(), 0, 0, style(head, weapon));
  counts.push({ head, oldCommands: a.g.logs.length, newCommands: b.g.logs.length });
  b.draw(b.g, 0x123456); assert.deepEqual(colors(b.g), [0x123456]);
  b.flash(0xabcdef, 90); b.draw(); assert.deepEqual(colors(b.g), [0xabcdef]);
  b.flashMs = 0; b.tint = 0x123456; b.draw();
  const palette = colors(b.g);
  results.push({ case: 'mono checks', head, ghostSolid: true, flashSolid: true, tintSolid: palette.every(c => c === 0x123456), tintPalette: palette.map(c => '0x' + c.toString(16)) });
}
results.push({ case: 'recorded Graphics method calls per normal idle draw', counts, note: 'not GPU draw calls or measured frame cost' });
{
  const b = new cur.Stickman(scene(), 0, 500, style('hood', 'sword')); b.root.setScale(1.55);
  const d = new rag.Ragdoll(scene(), b.ragdollSnapshot(), 300, -600, 5, 500, [0, 720], () => {});
  const a = new old.Stickman(scene(), 0, 500, style('hood', 'sword')); a.root.setScale(1.55);
  const od = new ragOld.Ragdoll(scene(), a.ragdollSnapshot(), 300, -600, 5, 500, [0, 720], () => {});
  results.push({ case: 'ragdoll Graphics method calls per draw', oldCommands: od.g.logs.length, newCommands: d.g.logs.length });
  let steps = 0; while (!d.done && steps < 300) { d.update(16); for (const p of Object.values(d.p)) assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y)); steps++; }
  assert.equal(d.done, true);
  results.push({ case: 'new snapshot ragdoll finite integration and expiry', steps, passed: true });
}
console.log(JSON.stringify(results, null, 2));
