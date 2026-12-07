let port = 5199;
const task = await taskSpace("ACT-A3 check");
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



const shot = async (name) => { await page.screenshot({path: `/Users/ddooby/Desktop/Ddooby/projects/ddooby-slayer/.codex-out/ACT-A3-shots/${name}.png`}); };
const common = `H.prepare();store.state.stage=14;scene.rng=()=>.91;const big=n=>scene.heroHp.constructor.of(n);
const mk=(kind,side,slot)=>{scene.spawnEnemy(false,slot,side,kind);const e=scene.enemies.at(-1);e.root.x=scene.stopX(e);e.root.y=e.laneY;e.hp=e.maxHp=big(1e15);e.atk=big(10);return e;};`;
await S(common+`const m1=mk('melee',-1,0),m2=mk('melee',-1,1),r1=mk('ranged',1,0),r2=mk('ranged',1,1),m3=mk('melee',1,0);window.__adv(300);H.r=r1;H.go(()=>{scene.enemyAttack(r1);});window.__adv(150+110);`);
await shot('ranged-throw');
await S(common+`const c=mk('charger',1,0),m=mk('melee',-1,0),m2=mk('melee',-1,1);window.__adv(300);H.go(()=>{scene.enemyAttack(c);});window.__adv(450);`);
await shot('charge-telegraph');
await S(common+`const c=mk('melee',1,0);window.__adv(300);const o=H.store.stats.bind(H.store);const base=o();H.store.stats=()=>({...base,dodge:.3});scene.rng=()=>.1;H.go(()=>{scene.enemyAttack(c);});window.__adv(230);`);
await shot('dodge-text');
await S(common+`const c=mk('melee',1,0);window.__adv(300);scene.hero.root.x=620;H.go(()=>{scene.enemyAttack(c);});window.__adv(230);`);
await shot('miss-text');
await task.finish({keep:[]});
