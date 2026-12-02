const task = await taskSpace("VIEW-01 lift timing QA");
console.log({ taskSpaceId: task.spaceId });
const page = task.page("p1");
await page.goto("http://127.0.0.1:5180/");
await page.waitForFunction(() => window.ddooby?.game.scene.getScene("battle")?.hero, undefined, { timeout: 12000 });
const result = await page.evaluate(async () => {
  const scene = window.ddooby.game.scene.getScene("battle");
  scene.clearEnemies();
  scene.spawnEnemy(false, 0, 1);
  const enemy = scene.enemies.at(-1);
  enemy.root.x = scene.stopX(enemy);
  scene.sideTimer[1] = Infinity;
  scene.attackCd = Infinity;
  const samples = [];
  const real = scene.settleLane.bind(scene);
  let started = scene.game.loop.time;
  scene.settleLane = (e, dt) => {
    const liftPresent = scene.tweens.getTweensOf(e.root).some(t => t.data?.some(d => d.key === "y") && !t.isDestroyed());
    const y = e.root.y;
    real(e, dt);
    if (liftPresent && e.root.y !== y) samples.push({ ms: Math.round(scene.game.loop.time - started), y: +y.toFixed(2), settled: +e.root.y.toFixed(2), lane: e.laneY, lockRemaining: Math.round(e.lockUntil - scene.game.loop.time) });
  };
  scene.damageEnemy(enemy, enemy.hp.mul(0), "heavy", undefined, { lift: true, push: 16 });
  await new Promise(resolve => setTimeout(resolve, 155));
  const yBeforeStall = enemy.root.y;
  const end = performance.now() + 650;
  while (performance.now() < end) {}
  await new Promise(resolve => setTimeout(resolve, 400));
  return { yBeforeStall, samples: samples.slice(0, 10), finalY: enemy.root.y };
});
console.log(JSON.stringify(result));
