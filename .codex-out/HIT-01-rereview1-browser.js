const task = await taskSpace("HIT-01 fix1 independent combat review");
const page = task.page("p1");
await page.cdp("Emulation.setDeviceMetricsOverride", {width: 412, height: 860, deviceScaleFactor: 1, mobile: true});
await page.goto("http://127.0.0.1:5180/");
await page.waitForFunction(() => !!window.ddooby?.game.scene.getScene("battle")?.hero, undefined, {timeout: 15000});
if (await page.evaluate(() => !!document.querySelector("#modal.open [data-action=claim]"))) await page.click("#modal [data-action=claim]");
const result = await page.evaluate(async () => {
  const {store, game} = window.ddooby;
  store.save = () => {};
  const scene = game.scene.getScene("battle");
  const proto = Object.getPrototypeOf(scene);
  const originalText = proto.damageText.bind(scene);
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const big = n => scene.heroHp.constructor.of(n);
  const home = 360;
  let log = [], attackers = [];
  const frames = [];
  const flash = scene.hero.flash.bind(scene.hero);
  const play = scene.hero.play.bind(scene.hero);
  let flashes = 0, poses = 0;
  scene.hero.flash = (...args) => { flashes++; return flash(...args); };
  scene.hero.play = (...args) => { poses++; return play(...args); };
  scene.damageText = (x, y, text, kind, color) => {
    originalText(x, y, text, kind, color);
    if (kind !== "hurt" && text !== "빗나감") return;
    const obj = scene.children.list.findLast(item => item.visible && item.list?.some(c => c.text === text));
    const b = obj?.getBounds();
    const nearest = attackers.filter(e => !e.dead).sort((a, b) => Math.abs(a.root.x-x) - Math.abs(b.root.x-x))[0];
    log.push({text, x: scene.hero.root.x, enemyX: nearest?.root.x, hp: scene.heroHp.format(),
      fill: obj?.list.at(-1)?.style.color, pop: obj?.scaleX, width: b?.width, height: b?.height,
      pitch: obj?.list.at(-1)?.style.fontSize, flashes, poses});
  };
  const currentStats = store.stats.bind(store);
  store.stats = () => ({...currentStats(), maxHp: big(1000), regen: big(0)});
  scene.rng = () => .91;
  const prepare = () => {
    scene.clearEnemies();
    scene.resetHeroBody();
    scene.hero.root.x = home;
    scene.heroHp = big(1000);
    scene.attackCd = scene.skillGap = scene.spawnCd = Infinity;
    scene.enemyTurns = () => {};
    scene.heroDead = false;
    log = []; attackers = []; flashes = poses = 0;
  };
  const spawn = (side, slot, boss = false, atk = 10) => {
    scene.spawnEnemy(boss, slot, side);
    const e = scene.enemies.at(-1);
    e.root.x = scene.stopX(e);
    e.hp = e.maxHp = big(1e15);
    e.atk = big(atk);
    attackers.push(e);
    return e;
  };
  const strike = (...enemies) => enemies.forEach(e => scene.enemyAttack(e));
  const outcome = () => ({events: log.slice(), hp: scene.heroHp.format(), dead: scene.heroDead,
    hpRatio: store.battle.heroHpRatio, flashes, poses, x: scene.hero.root.x});
  const out = {};
  prepare();
  const center = [1,-1].map(side => [0,1,2].map(slot => spawn(side,slot)));
  const boss = spawn(1, 0, true, 20);
  for (let i=0; i<3; i++) { strike(center[0][i], center[1][i]); await wait(320); }
  strike(boss); await wait(300);
  out.center = outcome();

  for (const x of [336,335,384,385,650,70]) {
    prepare();
    const right = spawn(1,0,false,10), left = spawn(-1,0,false,11);
    scene.hero.root.x = x;
    strike(right,left);
    await wait(270);
    out["x"+x] = outcome();
  }
  prepare();
  const dashRight = spawn(1, 0, false, 10), dashLeft = spawn(-1, 0, false, 11);
  strike(dashLeft);
  scene.heroAttack(dashRight);
  await wait(240);
  out.basicDash = outcome();
  await wait(850);
  for (const delay of [0,110]) {
    prepare();
    const right = spawn(1,0);
    scene.hero.root.x = 260;
    strike(right);
    setTimeout(() => scene.returnHome(scene.attackSeq), delay);
    await wait(330);
    out["return-"+delay] = outcome();
  }
  for (const skill of ["whirl","thunder"]) {
    prepare();
    const right = spawn(1,0,false,10), left = spawn(-1,0,false,11);
    store.state.skillLevels[skill] = 1;
    scene.hero.setFacing(1);
    const started = scene.castSkill(skill);
    await wait(skill === "thunder" ? 365 : 135);
    strike(right,left);
    await wait(360);
    out[skill] = {started,...outcome()};
    await wait(750);
  }
  prepare();
  const deathBoss = spawn(1,0,true,20);
  scene.hero.root.x = 300;
  scene.heroHp = big(1);
  strike(deathBoss); await wait(300);
  out.lethalMiss = outcome();
  scene.hero.root.x = home;
  strike(deathBoss); await wait(300);
  out.lethalHit = outcome();

  await wait(1450);
  const near = [];
  for (const side of [1,-1]) {
    prepare();
    const enemies = [0,1,2].map((slot) => spawn(side,slot,false,10+slot));
    const stops = enemies.map(e => scene.stopX(e));
    const expectedHits = enemies.map(e => e.atk.format()).sort();
    for (const [move,dist] of [["normal",54],["thrust",76],["kick",44]]) {
      for (const [slot,stop] of stops.entries()) {
        log = [];
        scene.hero.root.x = stop - side*dist;
        strike(...enemies);
        await wait(245);
        const hits=log.map(e=>e.text).sort();
        near.push({side,slot,move,hits,ok:JSON.stringify(hits)===JSON.stringify(expectedHits)});
      }
    }
  }
  out.near = near;
  prepare();
  const cadence = [];
  const turns = [1,-1].flatMap(side => [0,1,2].map(slot => spawn(side,slot)));
  const savedAttack = scene.enemyAttack;
  scene.enemyAttack = e => cadence.push({side:e.side,slot:e.slot});
  scene.sideTimer[1] = scene.sideTimer[-1] = 0;
  for (let i=0;i<3;i++) {
    proto.enemyTurns.call(scene, turns, 2.81);
    await wait(40);
  }
  out.cadence = {turns:cadence, timers:[scene.sideTimer[1],scene.sideTimer[-1]]};
  scene.enemyAttack = savedAttack;
  prepare();
  const show = spawn(1,0);
  scene.hero.root.x = 300;
  scene.time.delayedCall(195, () => {
    scene.damageText(show.root.x, show.root.y - 128 * show.scale - 10, "55", "normal");
    out.poolInfo = [...scene.dmgPool.keys()].filter(key => key.startsWith("normal|") || key.startsWith("miss|"));
    for (const item of scene.children.list.filter(o=>o.visible&&o.list?.some(c=>c.text==="빗나감"||c.text==="55"))) {
      const bounds = item.getBounds();
      frames.push({text: item.list.at(-1).text, color: item.list.at(-1).style.color, bounds: [bounds.x,bounds.y,bounds.width,bounds.height]});
    }
    scene.time.delayedCall(25, () => scene.scene.pause());
  });
  strike(show); await wait(350);
  out.overlap = frames;
  return out;
});
console.log(JSON.stringify(Object.fromEntries(Object.entries(result).map(([name,value]) => [name,{
  ...value,
  ...(Array.isArray(value) ? {rows:value} : {}),
  events:value.events?.map(({text,x,enemyX,hp,fill,pitch,pop})=>({text,x,enemyX,hp,fill,pitch,pop}))
}]))));
try {
  const screenshot = await page.screenshot({path: "/Users/ddooby/Desktop/Ddooby/projects/ddooby-slayer/.codex-out/HIT-01-shots/review-fix1-miss-style.png"});
  console.log({screenshot});
} finally {
  await task.finish({keep: []});
}
