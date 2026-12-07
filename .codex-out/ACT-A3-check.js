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


const out = {};
// 1 wave composition
out.waves = await S(`scene.rng=Math.random;const r={};for(const st of [5,6,12,30]){store.state.stage=st;const c={melee:0,ranged:0,charger:0};for(let i=0;i<60;i++){scene.clearEnemies();scene.enemies=[];scene.spawnWave(8);for(const e of scene.enemies)c[e.kind]++;}r[st]=c;}return r;`);
// 2 ranged: hit time, miss, kill, clear
out.rangedHit = await S(`store.state.stage=8;H.prepare();scene.spawnEnemy(false,0,1,'ranged');const e=scene.enemies.at(-1);e.root.x=scene.stopX(e);e.root.y=e.laneY;e.hp=e.maxHp=scene.heroHp.constructor.of(1e15);e.atk=scene.heroHp.constructor.of(10);const ev=[];const th=scene.throwShot.bind(scene);scene.throwShot=(x)=>{ev.push('throw@'+Math.round(H.now()-H.t0));return th(x)};const tx=scene.damageText.bind(scene);scene.damageText=(x,y,t,k,c)=>{if(k==='hurt'||k==='miss'||k==='dodge')ev.push(k+'@'+Math.round(H.now()-H.t0));return tx(x,y,t,k,c)};H.go(()=>{H.t0=H.now();scene.enemyAttack(e);});await wait(900);return {dx:Math.round(e.root.x-360),ev,shots:scene.shots.length};`);
out.rangedMiss = await S(`store.state.stage=8;H.prepare();scene.spawnEnemy(false,0,1,'ranged');const e=scene.enemies.at(-1);e.root.x=scene.stopX(e);e.root.y=e.laneY;e.atk=scene.heroHp.constructor.of(10);const ev=[];const tx=scene.damageText.bind(scene);scene.damageText=(x,y,t,k,c)=>{if(k==='hurt'||k==='miss'||k==='dodge')ev.push(k+'@'+Math.round(H.now()-H.t0));return tx(x,y,t,k,c)};H.go(()=>{H.t0=H.now();scene.enemyAttack(e);});await wait(200);scene.hero.root.x=200;await wait(700);return {ev,hp:scene.heroHp.format(),shots:scene.shots.length};`);
out.rangedKill = await S(`store.state.stage=8;H.prepare();scene.spawnEnemy(false,0,1,'ranged');const e=scene.enemies.at(-1);e.root.x=scene.stopX(e);e.root.y=e.laneY;e.atk=scene.heroHp.constructor.of(10);H.go(()=>{H.t0=H.now();scene.enemyAttack(e);});await wait(250);const mid=scene.shots.length;scene.damageEnemy(e,e.hp.mul(2),'normal');const afterKill=scene.shots.length;await wait(600);return {mid,afterKill,hp:scene.heroHp.format()};`);
out.rangedClear = await S(`store.state.stage=8;H.prepare();scene.spawnEnemy(false,0,1,'ranged');const e=scene.enemies.at(-1);e.root.x=scene.stopX(e);e.root.y=e.laneY;e.atk=scene.heroHp.constructor.of(10);H.go(()=>{scene.enemyAttack(e);});await wait(250);const mid=scene.shots.length;scene.clearEnemies();const a=scene.shots.length;await wait(600);return {mid,a,hp:scene.heroHp.format()};`);
// 3 charger
out.chargeTime = await S(`store.state.stage=14;H.prepare();scene.spawnEnemy(false,0,1,'charger');const e=scene.enemies.at(-1);e.root.x=scene.stopX(e);e.root.y=e.laneY;e.atk=scene.heroHp.constructor.of(10);const ev=[];const tx=scene.damageText.bind(scene);scene.damageText=(x,y,t,k,c)=>{if(k==='hurt'||k==='miss'||k==='dodge')ev.push(k+'@'+Math.round(H.now()-H.t0));return tx(x,y,t,k,c)};H.go(()=>{H.t0=H.now();scene.enemyAttack(e);});let fanGone=null;for(let i=0;i<80;i++){window.__adv(1000/60);if(fanGone===null&&!e.fan)fanGone=Math.round(H.now()-H.t0);}return {ev,fanGone,x:Math.round(e.root.x),stop:scene.stopX(e)};`);
out.chargeKill = await S(`store.state.stage=14;H.prepare();scene.spawnEnemy(false,0,1,'charger');const e=scene.enemies.at(-1);e.root.x=scene.stopX(e);e.root.y=e.laneY;e.hp=e.maxHp=scene.heroHp.constructor.of(1e15);e.atk=scene.heroHp.constructor.of(10);H.go(()=>{scene.enemyAttack(e);});await wait(400);const fanBefore=!!e.fan;scene.damageEnemy(e,e.hp.mul(2),'normal');const fanAfter=!!e.fan;await wait(900);return {fanBefore,fanAfter,hp:scene.heroHp.format()};`);
out.chargeMiss = await S(`store.state.stage=14;H.prepare();scene.spawnEnemy(false,0,1,'charger');const e=scene.enemies.at(-1);e.root.x=scene.stopX(e);e.root.y=e.laneY;e.atk=scene.heroHp.constructor.of(10);const ev=[];const tx=scene.damageText.bind(scene);scene.damageText=(x,y,t,k,c)=>{if(k==='hurt'||k==='miss')ev.push(k+'@'+Math.round(H.now()-H.t0));return tx(x,y,t,k,c)};H.go(()=>{H.t0=H.now();scene.enemyAttack(e);});await wait(400);scene.hero.root.x=620;await wait(700);return {ev,hp:scene.heroHp.format()};`);
// 4 dodge
for (const [name,r] of [['dodgeYes',.1],['dodgeNo',.9]]) out[name] = await S(`H.prepare();const e=H.spawn(1,0);e.atk=scene.heroHp.constructor.of(10);const o=H.store.stats.bind(H.store);const base=o();H.store.stats=()=>({...base,dodge:.3});scene.rng=()=>${r};const ev=[];const tx=scene.damageText.bind(scene);scene.damageText=(x,y,t,k,c)=>{ev.push(k+':'+t);return tx(x,y,t,k,c)};const hp0=scene.heroHp.format();let hurt=0;const pl=scene.hero.play.bind(scene.hero);scene.hero.play=(...a)=>{hurt++;return pl(...a)};H.go(()=>{scene.enemyAttack(e);});await wait(300);return {ev,hp0,hp:scene.heroHp.format(),hurtPoses:hurt};`);
// 5 dungeon end vs hit: cleanup (300ms) and the 183ms hit land on the same step
for (const mode of ['fixed','unfixed']) for (const big of [false,true]) out['dungeon-'+mode+(big?'220':'60')] = await S(`H.prepare();const e=H.spawn(1,0);e.atk=scene.heroHp.constructor.of(10);scene.dungeon={kind:'gold',level:1,timeLeft:99,kills:0,bossSpawned:false};const ev=[];const tx=scene.damageText.bind(scene);scene.damageText=(x,y,t,k,c)=>{ev.push(k);return tx(x,y,t,k,c)};scene.endDungeon(false);${mode==='unfixed'?'scene.endingRun=false;':''}${big?'window.__adv(100);scene.enemyAttack(e);window.__adv(17);window.__tick(220);window.__tick(220);':'window.__adv(117);scene.enemyAttack(e);await wait(500);'}return {ev,hp:scene.heroHp.format(),dead:scene.heroDead};`);
console.log(JSON.stringify(out,null,0));
await task.finish({keep:[]});
