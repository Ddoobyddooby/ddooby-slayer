const task=await taskSpace("WPN-02-03 independent QA");
console.log({taskSpaceId:task.spaceId});
const page=task.page("p1");
await page.cdp("Emulation.setDeviceMetricsOverride",{width:412,height:860,deviceScaleFactor:1,mobile:false});
await page.goto("http://127.0.0.1:5180/");
await page.waitForFunction(()=>!!window.ddooby?.game.scene.getScene("battle")?.hero,undefined,{timeout:15000});
await page.evaluate(()=>{
  const {store,game}=window.ddooby;
  store.save=()=>{};
  const scene=game.scene.getScene("battle");
  scene.attackCd=Infinity;scene.skillGap=Infinity;
  store.state.gems=1000;store.state.gear={};
  for(const family of ["sword","staff","claw"])for(let r=0;r<5;r++)for(let t=0;t<4;t++){
    store.state.gear[`weapon:${family}:${r}:${t}`]={level:1,copies:8,locked:false};
  }
  store.state.gear["armor:0:0"]={level:1,copies:0};
  store.state.equipped.weapon="weapon:sword:0:0";
  store.changed();
});
if(await page.evaluate(()=>!!document.querySelector("#modal.open [data-action=claim]")))await page.click("#modal [data-action=claim]");
await page.click('#tabs [data-tab="gear"]');
await page.waitForSelector(".gfam");
const sizes=[];
for(const w of [412,360])for(const h of [860,780,740]){
  await page.cdp("Emulation.setDeviceMetricsOverride",{width:w,height:h,deviceScaleFactor:1,mobile:false});
  await new Promise(r=>setTimeout(r,130));
  sizes.push(await page.evaluate(()=>{
    const list=document.querySelector(".glist");
    const chip=document.querySelector(".gchip input").getBoundingClientRect();
    const arm=document.querySelector(".gfam").getBoundingClientRect();
    return {w:innerWidth,h:innerHeight,chip:[chip.width,chip.height],list:list.getBoundingClientRect().height,scrollHeight:list.scrollHeight,
      horizontal:document.documentElement.scrollWidth,chipGroupBottom:arm.bottom};
  }));
}
await page.cdp("Emulation.setDeviceMetricsOverride",{width:360,height:860,deviceScaleFactor:1,mobile:false});
const ui=await page.evaluate(async()=>{
  const q=x=>document.querySelector(x);
  const wait=()=>new Promise(r=>setTimeout(r,260));
  const staff=()=>q('.gfam input[value="staff"]');
  q(".glist").scrollTop=100;
  staff().focus();staff().click();
  await wait();
  const filtered={count:document.querySelectorAll(".glist .gear").length,
    top:q(".glist").scrollTop,focus:document.activeElement===staff(),aria:q(".glist .gear").getAttribute("aria-label")};
  const left=q(".gleft"),right=q(".gright"),last=q(".glist").lastElementChild;
  q(".glist").scrollTop=q(".glist").scrollHeight;
  const scroll=q(".glist").scrollTop;
  const {store}=window.ddooby;
  store.state.gems=0;store.changed();await wait();
  const stable=[left===q(".gleft"),right===q(".gright"),last===q(".glist").lastElementChild,q(".glist").scrollTop===scroll];
  q('.gfilter input[value="armor"]').click();await wait();
  const armorNoChips=!q(".gfam");
  q('.gfilter input[value="weapon"]').click();await wait();
  const staffPersists=staff().checked;
  q('[data-tab="stats"]').click();await wait();q('[data-tab="gear"]').click();await wait();
  const persistsAcrossTabs=staff().checked;
  q('.glist .gear[data-id="weapon:staff:2:3"]').click();
  const detail=q("#modal .rtag").textContent;
  q('#modal [data-action="close"]').click();
  return {filtered,stable,armorNoChips,staffPersists,persistsAcrossTabs,detail};
});
const battle=await page.evaluate(async()=>{
  const {store,game}=window.ddooby;
  const {FAMILY_SWINGS}=await import("/src/scenes/stickman.ts");
  const scene=game.scene.getScene("battle"), hero=scene.hero;
  scene.clearEnemies();
  scene.spawnEnemy(false,0,1);
  const target=scene.enemies.at(-1);
  target.root.x=scene.stopX(target);
  target.hp=target.maxHp=target.hp.constructor.of(1e20);
  scene.sideTimer[1]=Infinity;
  store.state.equipped.weapon="weapon:sword:0:0";
  store.state.skillLevels.slash=1;
  store.changed();
  scene.rng=()=>.99;
  const wait=ms=>new Promise(r=>setTimeout(r,ms));
  const log=[];
  const oldDamage=scene.damageEnemy.bind(scene);
  scene.damageEnemy=(enemy,dmg,kind,...rest)=>{
    log.push({kind,weapon:hero.style.weapon,family:scene.seqFamily,seq:scene.attackSeq,dmg:dmg.format()});
    oldDamage(enemy,dmg,kind,...rest);
  };
  scene.heroAttack(target);
  const sequence=scene.attackSeq;
  await wait(115);
  store.state.equipped.weapon="weapon:staff:4:0";store.changed();
  const before={weapon:hero.style.weapon,family:scene.seqFamily,normalHitCount:log.filter(x=>x.kind==="normal").length};
  const slash=scene.castSkill("slash");
  const during={weapon:hero.style.weapon,family:scene.seqFamily,sequenceUnchanged:sequence===scene.attackSeq};
  await wait(660);
  const axes=[];
  for(const rarity of [2,4]){
    scene.applyFamily("staff",rarity);
    for(const f of [-1,1]){
      hero.setFacing(f);hero.mode="idle";
      for(const [tag,pose] of [["idle",hero.modePose()],["thrust",FAMILY_SWINGS.staff[2][1]]]){
        const j=hero.joints(pose);
        const px=j.wTip[0]-j.hdF[0],py=j.wTip[1]-j.hdF[1];
        const g={tri:0,fillStyle(){return this;},lineStyle(){return this;},lineBetween(){},fillCircle(){},fillTriangle(){this.tri++;}};
        hero.drawWeapon(g,j);
        const off=Math.abs(px*(j.hdB[1]-j.hdF[1])-py*(j.hdB[0]-j.hdF[0]))/Math.hypot(px,py);
        axes.push({rarity,f,tag,forwardTip:Math.round(px*f*100)/100,bladeTriangles:g.tri,backGripAxisGap:Math.round(off*100)/100});
      }
    }
  }
  return {before,slash,during,log,axes};
});
console.log(JSON.stringify({sizes,ui,battle}));
