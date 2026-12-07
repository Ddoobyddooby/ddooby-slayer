let port = 5180;
const task = await taskSpace("ACT-A4 independent review");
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
  scene.damageText = (x, y, text, kind, c) => { if (kind === 'hurt' || kind === 'dodge' || text === '빗나감') H.ev.push({k: kind, t: Math.round(now() - H.t0)}); return txtOrig(x, y, text, kind, c); };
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



const out = {};
const boss = `const big=n=>scene.heroHp.constructor.of(n);const startBoss=(st)=>{H.prepare();store.state.stage=st;store.state.stageKills=0;scene.bossActive=true;scene.bossTimer=1e9;scene.spawnEnemy(true,0);const b=scene.enemies.at(-1);b.root.x=scene.stopX(b);b.root.y=b.laneY;b.hp=b.maxHp=big(1e15);b.atk=big(10);scene.heroHp=big(1e12);return b;};`;

out.spawnedAtDefeat=await S(boss+`const b=startBoss(20);scene.bossFx.slamCd=Infinity;scene.bossFx.summonCd=Infinity;scene.startSummon(b,2);await wait(750);const minions=scene.aliveEnemies().filter(e=>e.minion);scene.onHeroDeath();const immediate=minions.map(m=>({dead:m.dead,visible:m.root.visible,active:m.root.active}));await wait(700);const later=minions.map(m=>({dead:m.dead,visible:m.root.visible,active:m.root.active}));await wait(650);return {immediate,later,remaining:scene.aliveEnemies().filter(e=>e.minion).length,log:fmt()};`);
out.earlyAndDungeon=await S(boss+`const cases=[];for(const spec of [[9,false],[50,true]]){const [stage,gem]=spec;const b=startBoss(stage);scene.dungeon=gem?{kind:"gem",level:1,timeLeft:45,bossSpawned:true,kills:0}:null;scene.bossActive=true;scene.bossFx.slamCd=0;scene.bossFx.summonCd=0;let draws=0;scene.rng=()=>{draws++;return .9;};H.t0=H.now();scene.enemyAttack(b);await wait(1000);cases.push({stage,gem,draws,log:fmt(),slam:!!scene.slam,seals:scene.seals.length,enraged:!!b.enraged});scene.dungeon=null;}return cases;`);

out.hitstopAtImpact=await S(boss+`const b=startBoss(20);scene.tickBoss=()=>{};H.t0=H.now();let slamAt,spawnAt=[];const strike=scene.strikeHero.bind(scene);scene.strikeHero=(...args)=>{slamAt={t:Math.round(H.now()-H.t0),hitstop:scene.hitstopMs};return strike(...args);};const spawn=scene.spawnEnemy.bind(scene);scene.spawnEnemy=(...args)=>{if(args[4])spawnAt.push({t:Math.round(H.now()-H.t0),hitstop:scene.hitstopMs});return spawn(...args);};scene.startSlam(b);scene.startSummon(b,2);await wait(683);scene.hitstop(250,true);await wait(700);return {slamAt,spawnAt};`);
out.slamAtFreeze=await S(boss+`const b=startBoss(10);scene.tickBoss=()=>{};H.t0=H.now();const hits=[];const strike=scene.strikeHero.bind(scene);scene.strikeHero=(...args)=>{hits.push({t:Math.round(H.now()-H.t0),hitstop:scene.hitstopMs});return strike(...args);};scene.startSlam(b);await wait(883);scene.hitstop(250,true);await wait(500);return hits;`);
out.ragdoll=await S(boss+`const b=startBoss(30);scene.tickBoss=()=>{};const colors=[];const snapshot=b.stick.ragdollSnapshot.bind(b.stick);b.stick.ragdollSnapshot=()=>{const result=snapshot();colors.push(result.color);return result;};scene.enrageBoss(b);await wait(700);scene.damageEnemy(b,b.hp.mul(2),"normal");await wait(570);return {colors,base:b.color,tint:b.stick.tint};`);
console.log(JSON.stringify(out));
await task.finish({keep:[]});
