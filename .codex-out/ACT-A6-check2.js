// usage: set port below (5199 = working tree, 5185 = HEAD baseline). Prints JSON per scenario.
let port = 5199;
const task = await taskSpace("ACT-A6 check");
const page = task.page("p1");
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
  const H = window.__H = {fam: 'sword', t0: 0, ev: [], rngN: 0, rngSeq: []};
  store.stats = () => ({...orig(), aspd: 1, maxHp: big(1e12), regen: big(0), hits: 1, crit: 0, critChance: 0});
  let seed = 12345; scene.rng = () => { H.rngN++; seed = (seed * 1103515245 + 12345) & 0x7fffffff; const v = seed / 0x7fffffff; if (H.rngSeq.length < 40) H.rngSeq.push(+v.toFixed(4)); return v; };
  scene.equippedLook = () => ({family: H.fam, rarity: 0});
  const dmgOrig = scene.damageEnemy.bind(scene);
  scene.damageEnemy = (e, d, kind, c, fx) => { H.ev.push({k: 'dmg', kind, t: Math.round(now() - H.t0), d: d.format(), hp: e.hp.format(), fx: JSON.stringify(fx ?? {})}); return dmgOrig(e, d, kind, c, fx); };
  const play = scene.hero.play.bind(scene.hero);
  scene.hero.play = (frames, o) => { H.ev.push({k: 'play', t: Math.round(now() - H.t0), poses: frames.map(f => [f[0].aF, f[0].lean, f[0].hipY, Math.round(f[1])].join('/')).join(' ')}); return play(frames, o); };
  H.prepare = () => {
    scene.clearEnemies(); scene.resetHeroBody(); scene.hero.root.x = 360; scene.hero.root.setAlpha(1);
    scene.heroHp = big(1e12); scene.heroDead = false; scene.attackCd = scene.skillGap = scene.spawnCd = Infinity;
    scene.enemyTurns = () => {}; scene.seqHold = null; H.ev = []; H.rngN = 0; H.rngSeq = []; scene.heavyIdx = 0; scene.swingIdx = 0;
  };
  H.spawn = (side, slot, hp, boss = false, minion = false) => { scene.spawnEnemy(boss, slot, side, 'melee', minion); const e = scene.enemies.at(-1); e.root.x = scene.stopX(e); e.root.y = e.laneY; e.hp = e.maxHp = big(hp); e.atk = big(10); return e; };
  H.now = now; H.scene = scene; H.store = store;
});
};
const run = async (code) => page.evaluate(`(async()=>{const H=window.__H, scene=H.scene, store=H.store, wait=async ms=>window.__adv(ms); const done=()=>JSON.stringify({ev:H.ev,rngN:H.rngN,rngSeq:H.rngSeq,heavyIdx:scene.heavyIdx,fxLive:scene.fx.live.size,tw:scene.tweens.getTweens().length,alive:scene.enemies.filter(e=>!e.dead).length}); ${code}})()`);
const S = async (code) => { await setup(); return run(code); };
const out = {};
const tail = `window.__adv(1800); return done()+'|hold='+(scene.seqHold?'held':'none')+'|dirty='+scene.lookDirty+'|dead='+scene.heroDead+'|x='+Math.round(scene.hero.root.x);`;
const fin = (fam, mid) => `H.fam='${fam}'; H.prepare(); H.spawn(1,0,7); H.t0=H.now(); scene.heroAttack(scene.enemies[0]); window.__adv(${mid}); `;
for (const fam of ['sword','staff','claw']) {
  out['death-'+fam] = await S(fin(fam, 440) + `scene.onHeroDeath ? scene.onHeroDeath() : (scene.heroDead=true); ` + tail);
  out['clear-'+fam] = await S(fin(fam, 330) + `scene.clearEnemies(); ` + tail);
  out['skill-'+fam] = await S(fin(fam, 330) + `store.state.skillLevels.whirl=1; scene.castSkill('whirl'); ` + tail);
  out['swap-'+fam] = await S(fin(fam, 330) + `H.fam='${fam==='sword'?'claw':'sword'}'; ` + tail);
}
console.log(JSON.stringify(out));
await task.finish({keep:[]});
