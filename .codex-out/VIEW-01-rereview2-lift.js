// Run against the local project dev server with ego-browser nodejs -e.
const task = await taskSpace("VIEW-01 rereview 2 lift QA");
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
  const observed = { activeFrames: 0, competingYWrites: 0 };
  const real = scene.settleLane.bind(scene);
  function activeTracks(e, key) {
    return scene.tweens.getTweensOf(e.root).filter(tween =>
      tween.data?.some(track => track.key === key) && !tween.isDestroyed() &&
      !tween.isPendingRemove() && !tween.isFinished());
  }
  scene.settleLane = (e, dt) => {
    const activeLift = activeTracks(e, "y").length > 0;
    const before = e.root.y;
    real(e, dt);
    if (activeLift) {
      observed.activeFrames++;
      if (e.root.y !== before) observed.competingYWrites++;
    }
  };
  const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
  const hit = amount => scene.damageEnemy(enemy, enemy.hp.constructor.of(amount), "heavy", undefined, { lift: true, push: 16 });
  const openingHp = enemy.hp;
  hit(2);
  const firstTween = enemy.liftTween;
  await delay(155);
  const airborne = enemy.root.y < enemy.laneY && activeTracks(enemy, "y").length === 1;
  const beforeRehit = enemy.hp;
  hit(3);
  const sameLift = enemy.liftTween === firstTween && activeTracks(enemy, "y").length === 1;
  const horizontalTweensAfterRehit = activeTracks(enemy, "x").length;
  const firstHit = openingHp.sub(beforeRehit).format();
  const secondHit = beforeRehit.sub(enemy.hp).format();
  const end = performance.now() + 650;
  while (performance.now() < end) {}
  await delay(480);
  const landed = Math.abs(enemy.root.y - enemy.laneY) < 0.3 && enemy.liftTween === null;
  hit(0);
  const liftCanRestart = enemy.liftTween && enemy.liftTween !== firstTween;
  await delay(145);
  const cancelled = enemy.liftTween;
  scene.tweens.killTweensOf(enemy.root);
  await delay(500);
  const cancellationRecovered = cancelled.isDestroyed() && enemy.liftTween === null &&
    Math.abs(enemy.root.y - enemy.laneY) < 0.3;
  return { ...observed, airborne, sameLift, horizontalTweensAfterRehit, firstHit, secondHit,
    landed, liftCanRestart: !!liftCanRestart, cancellationRecovered, finalY: enemy.root.y };
});
console.log(JSON.stringify(result));
if (result.activeFrames <= 0 || result.competingYWrites !== 0 || !result.airborne || !result.sameLift ||
    result.horizontalTweensAfterRehit < 1 || result.firstHit !== "2" || result.secondHit !== "3" ||
    !result.landed || !result.liftCanRestart || !result.cancellationRecovered) {
  throw new Error("Lift regression check failed");
}
