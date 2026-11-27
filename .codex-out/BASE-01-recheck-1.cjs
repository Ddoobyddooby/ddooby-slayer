const fs = require('node:fs');
const setup = fs.readFileSync('.codex-out/BASE-01-probe.cjs', 'utf8').split('const results = [];')[0];
new Function('require', setup + `
const results = [];
{
  const { s } = scene(); s.makeDmgText = () => ({}); s.prewarmDmgText();
  const keys = ['#cfe3ff', '#d0a8ff', '#ffffff'];
  assert.deepEqual(keys.map(c => s.dmgPool.get('skill|' + c).length), [6, 10, 6]);
  assert.equal([...s.dmgPool.keys()].filter(k => k.startsWith('skill|')).length, 3);
  results.push({ case: 'current three skill colors prewarmed', counts: [6, 10, 6] });
}
{
  const { s, timers, tweens, enemy } = scene(); const left = enemy(256); s.enemies = [left];
  s.heroAttack(left); s.castSkill('slash'); assert.equal(s.hero.facing, -1);
  timers.find(t => t.ms === 0).fn();
  const hits = []; s.damageEnemy = (e, dmg) => hits.push({ e, dmg });
  timers.filter(t => [60, 130, 200].includes(t.ms)).forEach(t => t.fn());
  const stars = tweens.filter(t => t.onUpdate && t.x === -60); assert.equal(stars.length, 3);
  for (const t of stars) for (let x = t.targets.x; x >= t.x; x -= 5) { t.targets.x = x; t.onUpdate(); }
  assert.equal(hits.length, 3); assert.ok(hits.every(h => h.e === left));
  const sum = hits.reduce((a, h) => a.add(h.dmg), core.Big.ZERO);
  assert.ok(Math.abs(sum.ratio(core.skillDamage(store.state, store.stats(), 'slash')) - 1) < 1e-12);
  results.push({ case: 'same-frame normal + slash left target', shots: stars.length, hits: hits.length, conserved: true });
}
// Re-aim from the current hero position for every emission, including crossing the target.
for (const x of [400, 150, 256, 256.5]) {
  const { s, timers, tweens, enemy } = scene(); s.enemies = [enemy(256)]; s.castSkill('slash');
  s.hero.root.x = x; timers.find(t => t.ms === 60).fn();
  const shot = tweens.find(t => t.onUpdate);
  const direction = x < 255 ? 1 : -1;
  assert.equal(shot.x, direction === 1 ? 780 : -60);
  assert.equal(shot.targets.x, x + 40 * direction);
}
results.push({ case: 'hero moved across / close to target', cases: 4, passed: true });
{
  const { s, timers, tweens, enemy } = scene(); const e = enemy(256); s.enemies = [e]; s.castSkill('slash');
  e.dead = true;
  Object.defineProperty(e, 'root', { get() { throw Error('dead target root accessed'); } });
  timers.filter(t => [60, 130, 200].includes(t.ms)).forEach(t => t.fn());
  assert.equal(tweens.filter(t => t.onUpdate && t.x === -60).length, 3);
  results.push({ case: 'dead target with unreadable root', safeFallback: true });
}
{
  const { s, timers, tweens, enemy } = scene(); s.enemies = [enemy(256)]; s.castSkill('slash');
  s.heroDead = true;
  timers.filter(t => [60, 130, 200].includes(t.ms)).forEach(t => t.fn());
  assert.equal(tweens.filter(t => t.onUpdate).length, 3);
  results.push({ case: 'hero death before queued shots', shotsStillEmitted: 3, note: 'unchanged behavior; hero root persists through death' });
}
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
  results.push({ case: 'normal plan arithmetic', cases, conserved: true });
}
console.log(JSON.stringify(results, null, 2));
`)(require);
