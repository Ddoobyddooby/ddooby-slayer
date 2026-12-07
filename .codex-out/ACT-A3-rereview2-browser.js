let port = 5180;
const task = await taskSpace("ACT-A3 fix2 independent review");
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
  H.spawn = (side, slot, boss = false, kind = 'melee') => { scene.spawnEnemy(boss, slot, side, kind); const e = scene.enemies.at(-1); e.root.x = scene.stopX(e); e.root.y = e.laneY; e.hp = e.maxHp = big(1e15); e.atk = big(10); return e; };
  H.now = now; H.scene = scene; H.store = store;
});
  await page.evaluate(() => { const H = window.__H; H.go = (fn) => { H.scene.events.once('update', fn); window.__adv(1000/60); }; });
};
const run = async (code) => page.evaluate(`(async()=>{const H=window.__H, scene=H.scene, store=H.store, wait=async ms=>window.__adv(ms); const fmt=()=>H.ev.map(x=>x.k+'@'+x.t).join(' '); ${code}})()`);

const S = async (code) => { await setup(); return run(code); };



const out = {};
out.waves=await S(`const samples=[];for(const [stage,dungeon] of [[1,null],[5,null],[6,null],[12,null],[25,"gold"],[25,"gem"]]){H.prepare();store.state.stage=stage;scene.dungeon=dungeon?{kind:dungeon,level:1,timeLeft:900,bossSpawned:false,kills:0}:null;let i=0;scene.rng=()=>[.9,.01,.07,.9,.35,.65,.05,.9][i++%8];scene.spawnWave(5);const es=scene.enemies.map(e=>({kind:e.kind,side:e.side,slot:e.slot,stop:scene.stopX(e),head:e.stick.style.head}));samples.push({stage,dungeon,draws:i,es});}return samples;`);
for(const mode of ["hit","cross","kill","clear","death","restart","pause","hitstop"])out["shot-"+mode]=await S(`H.prepare();H.t0=H.now();const e=H.spawn(1,0,false,"ranged");const oldHero=scene.hero;scene.enemyAttack(e);await wait(183);const shot=scene.shots[0],img=shot?.img;const mid=scene.shots.length;let data={mid};
 if("${mode}"==="cross"){scene.hero.root.x=480;while(scene.shots.length&&shot.img.x>480)window.__tick(1000/60);data={...data,crossX:shot.img.x,crossY:shot.img.y,heroX:scene.hero.root.x,heroY:scene.heroFootY,atCross:fmt()};}
 if("${mode}"==="kill")scene.damageEnemy(e,e.hp.mul(2),"normal");
 if("${mode}"==="death")scene.onHeroDeath();
 if("${mode}"==="clear")scene.clearEnemies();
 if("${mode}"==="restart"){scene.scene.restart();try{await wait(700);}catch(err){return {error:String(err),mid,newHero:oldHero!==scene.hero,oldImgDestroyed:!img?.scene};}return {mid,after:scene.shots.length,newHero:oldHero!==scene.hero,oldImgDestroyed:!img?.scene,ev:fmt()};}
 if("${mode}"==="pause"||"${mode}"==="hitstop"){const tick0=shot.t;if("${mode}"==="pause")scene.scene.pause();else scene.hitstop(260,true);await wait(200);data.flightDelta=shot.t-tick0;if("${mode}"==="pause")scene.scene.resume();}
 const immediately=scene.shots.length;const active=!!img?.active;
 await wait(1600);return {...data,immediately,active,after:scene.shots.length,live:scene.fx.live.has(img),events:fmt(),dead:scene.heroDead};`);
for(const mode of ["hit","kill","death","dodge","lateEnter"])out["charge-"+mode]=await S(`H.prepare();H.t0=H.now();const e=H.spawn(1,0,false,"charger");const base=store.stats.bind(store);if("${mode}"==="dodge"){store.stats=()=>({...base(),dodge:.3});scene.rng=()=>.1;}
 if("${mode}"==="lateEnter")scene.hero.root.x=570;
 scene.enemyAttack(e);await wait(383);const fan=e.fan;
 if("${mode}"==="kill")scene.damageEnemy(e,e.hp.mul(2),"normal");
 if("${mode}"==="death")scene.onHeroDeath();
 const immediate=!!e.fan;let gone=null;for(let i=0;i<85;i++){window.__tick(1000/60);if(!e.fan&&gone===null)gone=Math.round(H.now()-H.t0);}
 return {fan0:!!fan,immediate,gone,fanDestroyed:!fan?.scene,events:fmt(),charging:e.charging,x:e.root.x,stop:scene.stopX(e)};`);
for(const [name,chance,roll,x] of [["zero",0,.1,360],["ok",.3,.1,360],["fail",.3,.9,360],["miss",.3,.1,325]])out["dodge-"+name]=await S(`H.prepare();const e=H.spawn(1,0,true);const base=store.stats.bind(store);store.stats=()=>({...base(),dodge:${chance}});let draws=0,flash=0,poses=0,shake=0;scene.rng=()=>{draws++;return ${roll};};for(const [obj,key,tick] of [[scene.hero,"flash",()=>flash++],[scene.hero,"play",()=>poses++],[scene.cameras.main,"shake",()=>shake++]]){const fn=obj[key].bind(obj);obj[key]=(...a)=>{tick();return fn(...a);};}scene.hero.root.x=${x};H.t0=H.now();scene.enemyAttack(e);await wait(430);return {events:fmt(),draws,flash,poses,shake};`);
out.dungeonMixed=await S(`H.prepare();scene.startDungeon("gold");const e=H.spawn(1,0);H.t0=H.now();scene.endDungeon(false);const ending0=scene.endingRun;await wait(100);scene.enemyAttack(e);window.__tick(220);const done={events:fmt(),ending:scene.endingRun};const next=H.spawn(1,0);scene.enemyAttack(next);await wait(430);return {ending0,done,then:fmt(),nextAllowed:scene.canHurt(next)};`);
out.dungeonBackToBack=await S(`H.prepare();const a=scene.startDungeon("gold");scene.endDungeon(true);await wait(450);const b=scene.startDungeon("gold");const next=H.spawn(1,0);scene.endDungeon(false);await wait(267);const oldDeadline={cleared:next.dead,ending:scene.endingRun};await wait(100);return {a,b,oldDeadline,ownDeadline:{cleared:next.dead,ending:scene.endingRun}};`);
for (const name of ["grazing","vertical","large","dodge","lethal"]) out["edge-"+name]=await S(`H.prepare();H.t0=H.now();const e=H.spawn(1,0,false,"ranged");const big=n=>scene.heroHp.constructor.of(n);const fixStats=store.stats.bind(store);
 if("${name}"==="dodge"){store.stats=()=>({...fixStats(),dodge:.3});scene.rng=()=>.1;}
 if("${name}"==="lethal"){scene.heroHp=big(1);scene.lastMaxHp=big(1e12);}
 scene.throwShot(e);
 if("${name}"==="lethal")scene.throwShot(H.spawn(-1,0,false,"ranged"));
 const imgs=scene.shots.map(s=>s.img),sh=scene.shots[0];let edge=null;
 if("${name}"==="grazing"){scene.hero.root.x=sh.x0+6;scene.heroFootY=sh.y0+65;scene.heroLane=scene.heroFootY-495;window.__tick(5);edge={x:sh.img.x,y:sh.img.y,heroX:scene.hero.root.x,foot:scene.heroFootY,trace:fmt()};}
 if("${name}"==="vertical"){scene.heroFootY=sh.ty+145;scene.heroLane=scene.heroFootY-495;edge={aimY:sh.ty,foot:scene.heroFootY};}
 if("${name}"==="large"){await wait(100);scene.hero.root.x=480;window.__tick(220);edge={trace:fmt(),length:scene.shots.length};}
 await wait(700);return {edge,trace:fmt(),shots:scene.shots.length,returned:imgs.every(i=>!scene.fx.live.has(i)),dead:scene.heroDead};`);
out.speedMatrix=await S(`const results=[];for(const side of [-1,1])for(const slot of [0,1]){H.prepare();H.t0=H.now();if(slot===1)H.spawn(side,0,false,"ranged");const e=H.spawn(side,slot,false,"ranged");scene.enemyAttack(e);await wait(183);const sh=scene.shots[0];const length=Math.hypot(sh.tx-sh.x0,sh.ty-sh.y0);const speed=length/sh.T;await wait(650);results.push({side,requestedSlot:slot,actualSlot:e.slot,stop:scene.stopX(e),length,speed,trace:fmt()});}return results;`);
for(const gap of [25,31,32,47,90])out["near-speed-"+gap]=await S(`H.prepare();H.t0=H.now();const e=H.spawn(1,0,false,"ranged");const origin=e.root.x-22*e.scale;scene.hero.root.x=origin-${gap};scene.throwShot(e);const sh=scene.shots[0];const length=Math.hypot(sh.tx-sh.x0,sh.ty-sh.y0);const speed=length/sh.T;scene.hero.root.x=360;await wait(800);const after800={shown:sh.img.active,trace:fmt()};await wait(4000);return {gap:${gap},length,speed,after800,final:fmt()};`);
out.missRelease=await S(`H.prepare();H.t0=H.now();const e=H.spawn(1,0,false,"ranged");scene.throwShot(e);const img=scene.shots[0].img;scene.hero.root.x=150;for(let i=0;i<100&&!fmt().includes("miss@");i++)window.__tick(1000/60);const whenMiss={trace:fmt(),shots:scene.shots.length,active:img.active,owned:scene.fx.live.has(img)};await wait(300);return {whenMiss,after:scene.shots.length};`);
out.gemBack=await S(`H.prepare();const p=scene.startDungeon("gem");const e=H.spawn(1,0,true);scene.endDungeon(true);await wait(750);const after={dead:e.dead,ending:scene.endingRun};const next=H.spawn(1,0);scene.hero.root.x=360;scene.enemyAttack(next);await wait(300);return {entered:p,after,trace:fmt(),available:scene.canHurt(next)};`);
out.rewards=await S(`H.prepare();const events=[];for(const kind of ["melee","ranged","charger"]){const e=H.spawn(1,0,false,kind),s=store.state,g=s.gold,stage=s.stageKills,k=s.counters.kills;scene.damageEnemy(e,e.hp.mul(2),"normal");events.push({kind,gold:s.gold.sub(g).format(),stage:s.stageKills-stage,k:s.counters.kills-k});}return events;`);
out.alloc=await S(`H.prepare();let emptyCopies=0, flightCopies=0;const slice=Array.prototype.slice;scene.shots.slice=function(...a){if(this.length)flightCopies++;else emptyCopies++;return slice.apply(this,a);};await wait(200);const e=H.spawn(1,0,false,"ranged");scene.throwShot(e);await wait(200);return {emptyCopies,flightCopies};`);
console.log(JSON.stringify(out));
await task.finish({keep:[]});
