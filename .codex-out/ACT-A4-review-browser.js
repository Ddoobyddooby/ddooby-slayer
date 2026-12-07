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
out.s9 = await S(boss+`const b=startBoss(9);let slam=0,seal=0;for(let i=0;i<60*30;i++){window.__tick(1000/60);if(scene.slam)slam++;if(scene.seals.length)seal++;}return {slam,seal,enraged:!!b.enraged};`);
out.slam = await S(boss+`const b=startBoss(10);const ev=[];const tx=scene.damageText.bind(scene);scene.damageText=(x,y,t,k,c)=>{if(k==='hurt'||k==='miss'||k==='dodge')ev.push(k+':'+t+'@'+Math.round(H.now()-H.t0));return tx(x,y,t,k,c)};H.t0=H.now();let start=null,end=null;for(let i=0;i<60*8;i++){window.__tick(1000/60);if(start===null&&scene.slam)start=Math.round(H.now()-H.t0);if(start!==null&&end===null&&!scene.slam)end=Math.round(H.now()-H.t0);}return {start,end,tele:end-start,ev,shake:0};`);
out.slamOut = await S(boss+`const b=startBoss(10);const ev=[];const tx=scene.damageText.bind(scene);scene.damageText=(x,y,t,k,c)=>{if(k==='hurt'||k==='miss'||k==='dodge')ev.push(k+':'+t);return tx(x,y,t,k,c)};let moved=false;for(let i=0;i<60*8;i++){window.__tick(1000/60);if(scene.slam&&!moved){moved=true;scene.hero.root.x=scene.slam.cx+130;}}return {ev};`);
out.slamDodge = await S(boss+`const b=startBoss(10);const o=H.store.stats.bind(H.store);const base=o();H.store.stats=()=>({...base,dodge:.3});scene.rng=()=>.1;const ev=[];const tx=scene.damageText.bind(scene);scene.damageText=(x,y,t,k,c)=>{if(k==='hurt'||k==='miss'||k==='dodge')ev.push(k);return tx(x,y,t,k,c)};for(let i=0;i<60*8;i++)window.__tick(1000/60);return {ev};`);
out.slamCancel = await S(boss+`const out={};for(const how of ['clear','bossdead','herodead']){const b=startBoss(10);const ev=[];const tx=scene.damageText.bind(scene);scene.damageText=(x,y,t,k,c)=>{if(k==='hurt')ev.push(k);return tx(x,y,t,k,c)};for(let i=0;i<60*7&&!scene.slam;i++)window.__tick(1000/60);window.__adv(300);const had=!!scene.slam;if(how==='bossdead')scene.damageEnemy(b,b.hp.mul(2),'normal');else if(how==='herodead')scene.onHeroDeath();else scene.clearEnemies();const after=!!scene.slam;window.__adv(1200);out[how]={had,after,ev:ev.length,gfx:scene.children.list.filter(o=>o.type==='Graphics'&&o.active&&o.alpha>0&&o.depth<10.5&&false).length};scene.heroDead=false;scene.heroHp=big(1e12);}return out;`);
out.summon = await S(boss+`const b=startBoss(20);const kills0=store.state.counters.kills,gold0=store.state.gold.format(),sk=store.state.stageKills;let maxAlive=0,sealMax=0,mins=0;for(let i=0;i<60*20;i++){window.__tick(1000/60);maxAlive=Math.max(maxAlive,scene.aliveEnemies().length);sealMax=Math.max(sealMax,scene.seals.length);mins=Math.max(mins,scene.enemies.filter(e=>e.minion&&!e.dead).length);}const m=scene.enemies.find(e=>e.minion&&!e.dead);const info={mins,maxAlive,sealMax,minHp:m?m.hp.format():null,bossHp:b.hp.format(),minAtk:m?m.atk.format():null};const g1=store.state.gold.format(),k1=store.state.counters.kills,t1=store.state.totalKills;if(m)scene.damageEnemy(m,m.hp.mul(2),'normal');const afterMin={kills:store.state.counters.kills-k1,total:store.state.totalKills-t1,gold:store.state.gold.format()===g1,stageKills:store.state.stageKills-sk};scene.damageEnemy(b,b.hp.mul(2),'normal');window.__adv(100);const left=scene.enemies.filter(e=>e.minion&&!e.dead).length;window.__adv(600);return {info,afterMin,left,bossActive:scene.bossActive,seals:scene.seals.length};`);
out.summonFail = await S(boss+`const b=startBoss(20);for(let i=0;i<60*12;i++)window.__tick(1000/60);scene.bossTimer=0.01;window.__adv(400);return {bossActive:scene.bossActive,alive:scene.aliveEnemies().length,seals:scene.seals.length};`);
out.enrage = await S(boss+`const b=startBoss(30);const atk0=b.atk.format();let n=0;const st=b.stick;const w=scene.enrageBoss.bind(scene);scene.enrageBoss=(x)=>{n++;return w(x)};for(let i=0;i<60*2;i++)window.__tick(1000/60);const before=n;b.hp=b.maxHp.mul(0.2);for(let i=0;i<60*3;i++)window.__tick(1000/60);b.hp=b.maxHp.mul(0.1);for(let i=0;i<60*3;i++)window.__tick(1000/60);return {before,n,atk0,atk:b.atk.format(),cape:b.stick.style.cape,tint:b.stick.tint,enraged:b.enraged};`);
out.enrageDead = await S(boss+`const b=startBoss(30);let n=0;const w=scene.enrageBoss.bind(scene);scene.enrageBoss=(x)=>{n++;return w(x)};window.__adv(100);scene.damageEnemy(b,b.hp.mul(2),'normal');window.__adv(500);return {n};`);

out.shakeOnDodge=await S(boss+`const b=startBoss(10);const base=store.stats.bind(store);store.stats=()=>({...base(),dodge:.3});scene.rng=()=>.1;let shakes=[];const shake=scene.cameras.main.shake.bind(scene.cameras.main);scene.cameras.main.shake=(...a)=>{shakes.push(a.slice(0,2));return shake(...a)};H.t0=H.now();scene.startSlam(b);await wait(950);return {log:fmt(),shakes};`);
out.slamCooldown=await S(boss+`startBoss(20);H.t0=H.now();const stamps=[];for(const [name,key] of [["slam","startSlam"],["summon","startSummon"]]){const fn=scene[key].bind(scene);scene[key]=(...a)=>{stamps.push([name,Math.round(H.now()-H.t0)]);return fn(...a)};}await wait(27000);return stamps;`);
out.warnNormal=await S(boss+`const b=startBoss(10);let i=0;H.t0=H.now();scene.bossFx.slamCd=0;scene.sideTimer[1]=0;scene.enemyTurns=Object.getPrototypeOf(scene).enemyTurns;while(i++<100)window.__tick(1000/60);return fmt();`);
out.sealSlots=await S(boss+`const b=startBoss(25);scene.tickBoss=()=>{};const sample=[];for(let i=0;i<6;i++){const alive=scene.aliveEnemies().length;scene.startSummon(b,Math.min(2,8-alive));await wait(740);const stuck=scene.aliveEnemies().filter(e=>e.side===1).map(e=>[e.boss?"boss":"minion",e.slot,e.root.x,e.laneY]);sample.push(stuck);for(const e of scene.aliveEnemies())if(e.minion&&e.side<0)scene.damageEnemy(e,e.hp.mul(2),"normal");}return sample;`);
for(const how of ["hero","stage","dungeon","restart","pause","hitstop"])out["life-"+how]=await S(boss+`const b=startBoss(30);scene.bossFx.slamCd=Infinity;scene.bossFx.summonCd=Infinity;scene.startSummon(b,2);scene.startSlam(b);const gfx=[scene.slam.g,...scene.seals];await wait(150);const old=scene.hero;const h=scene.heroHp;
 if("${how}"==="hero")scene.onHeroDeath();
 if("${how}"==="stage")scene.bossTimer=.01;
 if("${how}"==="dungeon")scene.startDungeon("gold");
 if("${how}"==="restart")scene.scene.restart();
 if("${how}"==="pause")scene.scene.pause();
 if("${how}"==="hitstop")scene.hitstop(250,true);
 await wait("${how}"==="hero"?0:200);const after={dead:gfx.map(g=>!g.scene),slam:!!scene.slam,seals:scene.seals.length,heroReplaced:scene.hero!==old};
 if("${how}"==="pause")scene.scene.resume();
 await wait(950);return {after,log:fmt(),remaining:scene.aliveEnemies().filter(e=>e.minion).length,active:scene.bossActive,dead:scene.heroDead};`);
out.rageLayers=await S(boss+`const b=startBoss(30);const origCape=b.stick.style.cape;const before=b.atk.format();scene.enrageBoss(b);b.stick.flash(0xffffff,75);await wait(700);scene.sideTimer[1]=0;scene.enemyAttack=()=>{};Object.getPrototypeOf(scene).enemyTurns.call(scene,[b],.016);const raged={tint:b.stick.tint,cape:b.stick.style.cape,atk:b.atk.format(),timer:scene.sideTimer[1]};const rd=scene.toRagdoll.bind(scene);let deathColor;scene.toRagdoll=e=>{deathColor=e.color;return rd(e)};const originalColor=b.color;scene.damageEnemy(b,b.hp.mul(2),"normal");await wait(250);scene.spawnEnemy(true,0,1);const c=scene.enemies.at(-1);return {origCape,before,raged,deathColor,originalColor,next:{tint:c.stick.tint,enraged:!!c.enraged,casting:!!c.casting,atk:c.atk.format()}};`);
for (const n of [10,20,30,50]) for (const withPattern of [false,true]) out["fight-"+n+"-"+withPattern]=await S(boss+`const n=${n};const {stageInfo}=await import("/src/core/formulas.ts");const info=stageInfo(n);H.prepare();store.state.stage=n;store.state.stageKills=24;for(const id of Object.keys(store.state.skillLevels))store.state.skillLevels[id]=0;const base=store.stats.bind(store);const max=info.bossAtk.mul(45);store.stats=()=>({...base(),atk:info.bossHp.div(27),maxHp:max,aspd:1.35,critRate:0,multiShot:0,regen:big(0),dodge:0});scene.heroHp=max;scene.lastMaxHp=max;scene.attackCd=.1;scene.enemyTurns=Object.getPrototypeOf(scene).enemyTurns;scene.bossActive=true;scene.bossTimer=45;scene.spawnEnemy(true,0,1);const b=scene.enemies.at(-1);b.root.x=scene.stopX(b);b.root.y=b.laneY;
 if(!${withPattern})scene.tickBoss=()=>{};
 const K={slam:0,slamHits:0,sum:0,enrage:0,minionDeaths:[],incoming:0};const born=new Map();
 for(const [key,field] of [["startSlam","slam"],["startSummon","sum"],["enrageBoss","enrage"]]){const fn=scene[key].bind(scene);scene[key]=(...a)=>{K[field]++;return fn(...a)};}
 const sw=scene.strikeHero.bind(scene);scene.strikeHero=(e,shake,m)=>{K.incoming++;if(m===1.5)K.slamHits++;return sw(e,shake,m);};
 const sp=scene.spawnEnemy.bind(scene);scene.spawnEnemy=(...a)=>{sp(...a);if(a[4])born.set(scene.enemies.at(-1),H.now());};
 const kill=scene.killEnemy.bind(scene);scene.killEnemy=e=>{if(born.has(e))K.minionDeaths.push(Math.round(H.now()-born.get(e)));return kill(e);};
 H.t0=H.now();let f=0;while(scene.bossActive&&f++<2700)window.__tick(1000/60);return {time:Math.round(H.now()-H.t0),won:store.state.stage===n+1,heroDead:scene.heroDead,damageInBossHitUnits:+max.sub(scene.heroHp).ratio(info.bossAtk).toFixed(3),...K};`);
console.log(JSON.stringify(out));
await task.finish({keep:[]});
