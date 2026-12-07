let port = 5184;
const task = await taskSpace("ACT-A2 fix2 independent" );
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

const all = {};
for (port of [5184,5180]) {
 const out = {};
 for (const aspd of [1,2,3]) out["basic"+aspd]=await S(`H.aspd=${aspd}; H.prepare(); const e=H.spawn(1,0); H.go(()=>{H.t0=H.now();scene.heroAttack(e);});await wait(900);return fmt();`);
 for(const boss of [false,true]) out[boss?"boss":"enemy"]=await S(`H.prepare(); const e=H.spawn(1,0,${boss});H.go(()=>{H.t0=H.now();scene.enemyAttack(e);});await wait(450);return fmt();`);
 for (const skill of ["slash","whirl","thunder"]) out[skill]=await S(`H.prepare();store.state.skillLevels["${skill}"]=1;H.spawn(1,0);H.spawn(-1,0);H.go(()=>{H.t0=H.now();scene.castSkill("${skill}");});await wait(1300);return fmt();`);
 out.postSlash=await S(`H.prepare();H.spawn(1,0);H.spawn(-1,0);store.state.skillLevels.slash=1;scene.events.once("postupdate",()=>{H.t0=H.now();scene.castSkill("slash");});window.__adv(17);await wait(1200);return fmt();`);
 out.hitstop=await S(`H.prepare();const e=H.spawn(1,0);H.go(()=>{H.t0=H.now();scene.enemyAttack(e);});await wait(167);scene.hitstop(260,true);await wait(500);return fmt();`);
 out.variable=await S(`H.prepare();const e=H.spawn(1,0);H.go(()=>{H.t0=H.now();scene.enemyAttack(e);}); await wait(17);window.__tick(220);const immediate=fmt();await wait(250);return {immediate,final:fmt()};`);
 out.clear=await S(`H.prepare();const e=H.spawn(1,0);H.go(()=>{H.t0=H.now();scene.heroAttack(e);});await wait(50);scene.clearEnemies();await wait(850);return {log:fmt(),hold:!!scene.seqHold,dead:scene.heroDead};`);
 out.gold=await S(`H.prepare();const e=H.spawn(1,0);H.go(()=>{H.t0=H.now();scene.heroAttack(e);});await wait(50);const entered=scene.startDungeon("gold");await wait(850);return {entered,log:fmt(),hold:!!scene.seqHold};`);
 out.death=await S(`H.prepare();const e=H.spawn(1,0);H.go(()=>{H.t0=H.now();scene.enemyAttack(e);});await wait(80);scene.onHeroDeath();await wait(1650);return {log:fmt(),dead:scene.heroDead};`);
 out.replace=await S(`H.prepare();const e=H.spawn(1,0);H.go(()=>{H.t0=H.now();scene.enemyAttack(e);});await wait(50);e.stick.play([]);await wait(450);return fmt();`);
 out.phase=await S(`H.prepare();const e=H.spawn(1,0);let hit, reached; H.go(()=>{H.t0=H.now();scene.enemyAttack(e);});const smash=e.stick.seq.find(seg=>seg.dur===70)?.pose;const txt=scene.damageText;scene.damageText=(...a)=>{if(a[3]==="hurt")hit={t:Math.round(H.now()-H.t0),seg:e.stick.segT,active:e.stick.seq[0]?.pose===smash};return txt(...a);};const step=e.stick.update.bind(e.stick);e.stick.update=d=>{const was=e.stick.seq[0]?.pose===smash;step(d);if(was&&e.stick.seq[0]?.pose!==smash)reached=Math.round(H.now()-H.t0);};await wait(450);return {hit,reached};`);
 out.paused=await S(`H.prepare();const e=H.spawn(1,0);H.go(()=>{H.t0=H.now();scene.enemyAttack(e);});await wait(50);scene.scene.pause();await wait(300);const paused=fmt();scene.scene.resume();await wait(350);return {paused,final:fmt()};`);
 if(port===5180)out.queue=await S(`H.prepare();const e=H.spawn(1,0);const events=[];e.stick.after(35,()=>events.push("a"));e.stick.after(55,()=>events.push("b"));e.stick.play([]);window.__tick(100);const batch=events.slice();e.stick.after(20,()=>events.push("destroyed"));e.stick.destroy();scene.enemies=[];await wait(150);return {batch,final:events};`);
 out.freeze=await S(`H.prepare();const e=H.spawn(1,0);H.go(()=>{H.t0=H.now();scene.enemyAttack(e);});await wait(50);e.stick.freeze(180);await wait(500);return fmt();`);
 out.simultaneous=await S(`H.prepare();const e=H.spawn(1,0);const big=n=>scene.heroHp.constructor.of(n);scene.hero.root.x=396;scene.heroHp=big(1);scene.lastMaxHp=big(1e12);e.hp=big(1);H.go(()=>{H.t0=H.now();scene.enemyAttack(e);});await wait(133);const look=scene.equippedLook(),hold={look,hit:false,pose:false};scene.seqHold=hold;scene.dashStrike(e,big(10),false,false,1,scene.attackSeq,true,look,hold);await wait(110);return {log:fmt(),heroDead:scene.heroDead,enemyDead:e.dead,heroHp:scene.heroHp.format()};`);
 out.deadlineOrder=await S(`H.prepare();const e=H.spawn(1,0), events=[];const queue=(actor,ms,name)=>actor.after?actor.after(ms,()=>events.push(name)):scene.time.delayedCall(ms,()=>events.push(name));queue(e.stick,80,"registeredFirstDueLater");queue(scene.hero,25,"registeredSecondDueEarlier");window.__tick(100);return events;`);
 out.dungeonExitMixed=await S(`H.prepare();H.t0=H.now();const entered=scene.startDungeon("gold");const e=H.spawn(1,0);scene.endDungeon(false);await wait(100);scene.enemyAttack(e);window.__tick(220);return {entered,log:fmt(),heroHp:scene.heroHp.format(),enemyCleared:e.dead,hold:!!scene.seqHold};`);
 if(port===5180)out.lifecycle=await S(`H.prepare();await wait(350);const listeners=()=>scene.events.listenerCount("preupdate");const base=listeners();let oldFired=0,newFired=0;const enemies=Array.from({length:200},()=>H.spawn(1,0));for(const e of enemies)e.stick.after(80,()=>oldFired++);const peak=listeners();for(const [i,e] of enemies.entries())i%2?e.root.destroy():e.stick.destroy();scene.enemies=[];const after=listeners();await wait(180);const e=H.spawn(1,0),old=scene.hero;old.after(500,()=>oldFired++);e.stick.after(500,()=>oldFired++);scene.scene.restart();await wait(650);const restarted=listeners();scene.hero.after(20,()=>newFired++);await wait(100);return {base,peak,after,restarted,newQueue:listeners(),replaced:old!==scene.hero,oldFired,newFired};`);
 if(port===5180)out.stress=await S(`H.prepare();const e=H.spawn(1,0),later=H.spawn(-1,0);const event=[];e.stick.after(20,()=>{event.push("first");e.stick.destroy();later.stick.after(1,()=>event.push("reentrant"));});e.stick.after(40,()=>event.push("afterDestroy"));window.__tick(100);const first=event.slice();window.__tick(17);return {first,event};`);
 out.HIT=await S(`H.prepare();const e=H.spawn(1,0);scene.hero.root.x=335;H.go(()=>{H.t0=H.now();scene.enemyAttack(e);});await wait(450);return fmt();`);
 all[port]=out;
 console.log(JSON.stringify({port,out}));
}
await task.finish({keep:[]});
