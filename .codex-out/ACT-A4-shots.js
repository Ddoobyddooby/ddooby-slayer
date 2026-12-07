let port = 5199;
const task = await taskSpace("ACT-A4 check");
const page = task.page("p1");
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
await page.cdp("Emulation.setDeviceMetricsOverride", {width: 412, height: 860, deviceScaleFactor: 1, mobile: true});
const setup = async () => {
await page.goto(`http://127.0.0.1:${port}/`);
await page.waitForFunction(() => !!window.ddooby?.game.scene.scenes.find(s => s.skillCd)?.hero, undefined, {timeout: 15000});
if (await page.evaluate(() => !!document.querySelector("#modal.open [data-action=claim]"))) await page.click("#modal [data-action=claim]");
await page.evaluate(() => {
  const {store, game} = window.ddooby;
  store.save = () => {};
  const scene = game.scene.scenes.find(s => s.skillCd);
  const big = n => scene.heroHp.constructor.of(n);
  game.loop.stop(); let vt = game.loop.time || performance.now(); const now = () => vt; let delta = 1000/60; scene.tweens.getDelta = () => delta; window.__tick = d => { delta = d; vt += d; game.loop.time=vt; game.step(vt,d); }; window.__adv = ms => { const n=Math.round(ms/(1000/60)); for(let i=0;i<n;i++)window.__tick(1000/60); };
  const orig = store.stats.bind(store);
  const H = window.__H = {aspd: 1, t0: 0, ev: []};
  store.stats = () => ({...orig(), aspd: H.aspd, maxHp: big(1e12), regen: big(0), hits: 1, crit: 0, critChance: 0});
  scene.rng = () => .91;
  const dmgOrig = scene.damageEnemy.bind(scene), txtOrig = scene.damageText.bind(scene);
  scene.damageEnemy = (e, d, kind, ...r) => { H.ev.push({k: kind, t: Math.round(now() - H.t0),hp:e.hp.format(),d:d.format()}); return dmgOrig(e, d, kind, ...r); };
  scene.damageText = (x, y, text, kind, c) => { if (kind === 'hurt' || text === '빗나감') H.ev.push({k: kind === 'hurt' ? 'hurt' : 'miss', t: Math.round(now() - H.t0)}); return txtOrig(x, y, text, kind, c); };
  const acq = scene.fx.acquire.bind(scene.fx);
  scene.fx.acquire = (x, y, key, ...r) => { if (key === 'shuriken') H.ev.push({k: 'throw', t: Math.round(now() - H.t0)}); return acq(x, y, key, ...r); };
  const dsOrig = scene.dashStrike.bind(scene);
  scene.dashStrike = (...a) => { H.ev.push({k: 'dash', t: Math.round(now() - H.t0)}); return dsOrig(...a); };
  H.prepare = () => {
    scene.clearEnemies(); scene.resetHeroBody(); scene.hero.root.x = 360; scene.hero.root.setAlpha(1);
    scene.heroHp = big(1e12); scene.heroDead = false; scene.attackCd = scene.skillGap = scene.spawnCd = Infinity;
    scene.enemyTurns = () => {}; scene.seqHold = null; H.ev = [];
  };
  H.spawn = (side, slot, boss = false) => { scene.spawnEnemy(boss, slot, side); const e = scene.enemies.at(-1); e.root.x = scene.stopX(e); e.root.y = e.laneY; e.hp = e.maxHp = big(1e15); e.atk = big(10); return e; };
  H.now = now; H.scene = scene; H.store = store;
});
  await page.evaluate(() => { const H = window.__H; H.go = (fn) => { H.scene.events.once('update', fn); window.__adv(1000/60); }; });
};
const run = async (code) => page.evaluate(`(async()=>{const H=window.__H, scene=H.scene, store=H.store, wait=async ms=>window.__adv(ms); const fmt=()=>H.ev.map(x=>x.k+'@'+x.t).join(' '); ${code}})()`);

const S = async (code) => { await setup(); return run(code); };




const shot = async (n) => { await page.screenshot({path: `/Users/ddooby/Desktop/Ddooby/projects/ddooby-slayer/.codex-out/ACT-A4-shots/${n}.png`}); };
const boss = `const big=n=>scene.heroHp.constructor.of(n);const startBoss=(st)=>{H.prepare();store.state.stage=st;scene.bossActive=true;scene.bossTimer=1e9;scene.spawnEnemy(true,0);const b=scene.enemies.at(-1);b.root.x=scene.stopX(b);b.root.y=b.laneY;b.hp=b.maxHp=big(1e15);b.atk=big(10);scene.heroHp=big(1e12);return b;};const until=(f,max=1500)=>{for(let i=0;i<max&&!f();i++)window.__tick(1000/60);};`;
await S(boss+`startBoss(10);until(()=>scene.slam);window.__adv(600);`); await shot('slam-telegraph');
await S(boss+`startBoss(10);until(()=>scene.slam);const id=scene.slam.id;until(()=>!scene.slam);window.__adv(80);`); await shot('slam-impact');
await S(boss+`startBoss(20);until(()=>scene.seals.length);window.__adv(500);`); await shot('summon-seal');
await S(boss+`startBoss(20);until(()=>scene.seals.length);until(()=>scene.enemies.some(e=>e.minion));window.__adv(300);`); await shot('summon-appear');
await S(boss+`const b=startBoss(30);window.__adv(200);`); await shot('enrage-before');
await S(boss+`const b=startBoss(30);window.__adv(100);b.hp=b.maxHp.mul(0.2);window.__adv(900);`); await shot('enrage-after');
await task.finish({keep:[]});
