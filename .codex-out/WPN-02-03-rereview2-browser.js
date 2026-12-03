const task=await taskSpace("WPN-02-03 rereview 2");
console.log({taskSpaceId:task.spaceId});
const page=task.page("p1");
await page.cdp("Emulation.setDeviceMetricsOverride",{width:412,height:860,deviceScaleFactor:1,mobile:true});
await page.goto("http://127.0.0.1:5180/");
await page.waitForFunction(()=>!!window.ddooby?.game.scene.getScene("battle")?.hero,undefined,{timeout:15000});
await page.evaluate(async()=>{
 const {store,game}=window.ddooby;store.save=()=>{};
 const scene=game.scene.getScene("battle");scene.attackCd=Infinity;scene.skillGap=Infinity;
 store.state.gems=1000;store.state.gear={};
 for(const family of ["sword","staff","claw"])for(let r=0;r<5;r++)for(let t=0;t<4;t++)store.state.gear[`weapon:${family}:${r}:${t}`]={level:1,copies:8,locked:false};
 store.state.gear["armor:0:0"]={level:1,copies:0};store.state.equipped={weapon:"weapon:sword:0:0",armor:"armor:0:0"};
 store.changed();await document.fonts.ready;
});
if(await page.evaluate(()=>!!document.querySelector("#modal.open [data-action=claim]")))await page.click("#modal [data-action=claim]");
await page.click('#tabs [data-tab="gear"]');
await page.waitForSelector(".gfam");
const result=[];
for(const width of [412,360]){
 let prev=-1,min=Infinity,drops=[],nofull=[],overlap=[],overflows=[],badDims=[],samples={};
 for(let height=720;height<=900;height++){
  await page.cdp("Emulation.setDeviceMetricsOverride",{width,height,deviceScaleFactor:1,mobile:true});
  const row=await page.evaluate(()=>{
    const r=q=>document.querySelector(q).getBoundingClientRect();
    const list=r(".glist"), first=r(".glist .gear"), summary=r(".gsum2"), foot=r(".gfoot");
    const slots=[...document.querySelectorAll(".gslot")].map(el=>el.getBoundingClientRect());
    const near=(a,b)=>a.x<b.right && a.right>b.x && a.y<b.bottom && a.bottom>b.y;
    const overlaps=slots.some((a,i)=>near(a,summary)||near(a,foot)||slots.slice(i+1).some(b=>near(a,b)));
    return {w:innerWidth,h:innerHeight,list:list.height,first:first.bottom<=list.bottom+0.01,overlaps,
       dw:document.documentElement.scrollWidth,chip:[r(".gchip input").width,r(".gchip input").height]};
  });
  if(row.w!==width||row.h!==height) badDims.push([height,row.w,row.h]);
  if(row.list<prev-0.01)drops.push([height,prev,row.list]);
  if(!row.first)nofull.push(height);
  if(row.overlaps)overlap.push(height);
  if(row.dw>width)overflows.push(height);
  min=Math.min(min,row.list);prev=row.list;
  if([720,740,754,755,780,798,799,800,860,900].includes(height))samples[height]=row;
 }
 result.push({width,min,drops,nofull,overlap,overflows,badDims,samples});
}
console.log(JSON.stringify({sweep:result}));
await page.cdp("Emulation.setDeviceMetricsOverride",{width:412,height:720,deviceScaleFactor:1,mobile:true});
const buttons=await page.evaluate(async()=>{
 const {store}=window.ddooby;
 const q=s=>document.querySelector(s);
 const buttons=[...document.querySelectorAll(".gacha button,.gfoot button")];
 const hit=buttons.map(x=>{const r=x.getBoundingClientRect();return x.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));});
 const draw=[];
 for(const n of [1,10]){
   q(`.gacha [data-n="${n}"]`).click();
   draw.push(document.querySelectorAll("#modal .draw .gear").length);
   q('#modal [data-action="close"]').click();
 }
 q('.gfoot [data-action="upgradeall"]').click();
 q('.gfoot [data-action="equipbest"]').click();
 return {hit,draw,upgraded:store.state.gear["weapon:sword:0:0"].level,best:store.state.equipped.weapon,
   hidden:[getComputedStyle(q(".gacha > div:first-child")).display,getComputedStyle(q(".gright h4")).display]};
});
const battle=await page.evaluate(async()=>{
 const {store,game}=window.ddooby;
 const scene=game.scene.getScene("battle");
 const dash=Object.getPrototypeOf(scene).dashStrike.bind(scene);
 const mark=Object.getPrototypeOf(scene).familyMark.bind(scene);
 const ending=Object.getPrototypeOf(scene).endSeqLook.bind(scene);
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 const spawn=side=>{
   scene.spawnEnemy(false,0,side);
   const e=scene.enemies.at(-1);e.root.x=scene.stopX(e);e.hp=e.maxHp=e.hp.constructor.of(1e20);
   scene.sideTimer[side]=Infinity;
   return e;
 };
 const equip=id=>{store.state.equipped.weapon=id;store.changed();};
 const sword="weapon:sword:0:0",staff="weapon:staff:4:0";
 store.state.skillLevels.slash=1;scene.rng=()=>.99;
 const cases={};
 for(const mode of ["retarget","heavy"]){
  scene.clearEnemies();
  const a=spawn(1),b=spawn(-1);
  equip(sword);let fired=false;
  const hits=[],ends=[];
  const dmg=Object.getPrototypeOf(scene).damageEnemy.bind(scene);
  scene.damageEnemy=(e,d,k,...rest)=>{if(k!=="skill")hits.push({weapon:scene.hero.style.weapon,side:e.side,kind:k});dmg(e,d,k,...rest);};
  scene.familyMark=(x,y,family,f,big)=>{marks.push({family,weapon:scene.hero.style.weapon});mark(x,y,family,f,big);};
  const marks=[];
  scene.endSeqLook=look=>{
    const active=scene.seqLook===look;
    const pose=scene.hero.seq.length;
    const busy=scene.hero.busy;
    ending(look);
    if(active)ends.push({remainingPoses:pose,busy,weapon:scene.hero.style.weapon,seqLook:scene.seqLook?.family??null});
  };
  scene.dashStrike=(...args)=>{
    dash(...args);
    if(fired||Boolean(args[3])!==(mode==="heavy"))return;
    fired=true;equip(staff);scene.castSkill("slash");
    if(mode==="retarget")a.dead=true;
  };
  scene.heroAttack(a);
  await wait(1100);
  cases[mode]={fired,hits,marks,ends,final:scene.hero.style.weapon};
 }
 scene.dashStrike=dash;
 scene.clearEnemies();
 const out=spawn(1);
 equip(sword);
 scene.heroAttack(out);
 equip(staff);
 out.dead=true;
 await wait(950);
 cases.noTarget={locked:scene.seqLook?.family??null,final:scene.hero.style.weapon};
 scene.clearEnemies();
 const target=spawn(1);
 equip(staff);
 scene.heroAttack(target);
 const oldHero=scene.hero;
 const before={locked:scene.seqLook?.family,shown:scene.shownLook?.family,weapon:oldHero.style.weapon};
 scene.enemies=[];
 scene.scene.restart();
 for(let i=0;i<40&&scene.hero===oldHero;i++)await wait(40);
 if(scene.hero===oldHero)throw new Error("Scene did not restart");
 const after={locked:scene.seqLook?.family??null,shown:scene.shownLook?.family,weapon:scene.hero.style.weapon};
 scene.attackCd=Infinity;scene.skillGap=Infinity;
 scene.heroAttack(spawn(1));
 await wait(300);
 cases.restart={before,after,next:{locked:scene.seqLook?.family??null,weapon:scene.hero.style.weapon,shown:scene.shownLook?.family}};
 return cases;
});
console.log(JSON.stringify({buttons,battle}));
