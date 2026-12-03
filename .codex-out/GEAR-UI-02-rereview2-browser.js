// Run against Vite production preview on port 5183 with ego-browser nodejs -e.
const task=await taskSpace("GEAR-UI-02 rereview 2");
console.log({taskSpaceId:task.spaceId});
const page=task.page("p1");
const timeout=(ms=220)=>new Promise(r=>setTimeout(r,ms));
const url="http://127.0.0.1:5183/";
await page.cdp("Network.enable");
await page.cdp("Network.setCacheDisabled",{cacheDisabled:true});
async function boot(width,height,blocked=false){
  await page.cdp("Emulation.setDeviceMetricsOverride",{width,height,deviceScaleFactor:1,mobile:false});
  await page.cdp("Network.setBlockedURLs",{urls:blocked?["*127.0.0.1:5183/assets/armor-r3-*.webp"]:[]});
  await page.goto(url);
  await page.waitForFunction(()=>!!window.ddooby?.game.scene.getScene("battle")?.hero,undefined,{timeout:15000});
  await page.evaluate(()=>{
    const {store,game}=window.ddooby;
    store.save=()=>{};
    const scene=game.scene.getScene("battle");
    scene.attackCd=Infinity;scene.skillGap=Infinity;
    store.state.gems=1000;store.state.gear={};
    for(const type of ["armor","weapon"]) for(let r=0;r<5;r++)for(let t=0;t<4;t++){
      store.state.gear[[type,r,t].join(":")]={level:1,copies:8,locked:false};
    }
    store.state.equipped={weapon:"weapon:3:3",armor:"armor:3:3"};
    store.changed();
  });
  if(await page.evaluate(()=>!!document.querySelector("#modal.open [data-action=claim]"))) await page.click("#modal [data-action=claim]");
  await page.click("#tabs [data-tab=gear]");
  await page.waitForSelector("#panel.pgear .glist");
}
function getGeometry(){
  const box=s=>document.querySelector(s).getBoundingClientRect();
  const list=box(".glist"), first=box(".glist .gear"), second=document.querySelectorAll(".glist .gear")[2].getBoundingClientRect();
  const sum=box(".gsum2"), lower=box(".gslot.off:last-child"), left=box(".gleft");
  const stage=box("#stage-wrap"), canvas=box("#game canvas"), skills=box("#skillbar");
  const {game}=window.ddooby; const camera=game.scene.getScene("battle").cameras.main;
  return {canvas:[canvas.width,canvas.height],phaser:[game.scale.displaySize.width,game.scale.displaySize.height],canvasLeft:canvas.left-stage.left,canvasRightBeyondStage:canvas.right-stage.right,skillInside:skills.bottom<=stage.bottom&&skills.top>=stage.top,camera:[camera.width,camera.height],silhouette:getComputedStyle(document.querySelector(".gstage"),"::before").backgroundImage!=="none",frameContent:document.querySelector("#panel-frame").clientHeight-parseFloat(getComputedStyle(document.querySelector("#panel-frame")).paddingTop)-parseFloat(getComputedStyle(document.querySelector("#panel-frame")).paddingBottom),overlap:lower.bottom>sum.top||lower.bottom>left.bottom,width:innerWidth,height:innerHeight,documentWidth:document.documentElement.scrollWidth,listHeight:list.height,
    row1:Math.round(first.bottom-list.top),row2:Math.round(second.bottom-list.top),
    firstTwoComplete:[first,second].filter(row=>row.bottom<=list.bottom).length,
    lowerSlotBottom:Math.round(lower.bottom),summaryTop:Math.round(sum.top),leftBottom:Math.round(left.bottom),
    summonHelp:getComputedStyle(document.querySelector(".gacha small")).display};
}
let layout=[];
await boot(412,860);
for(const [width,height] of [412,360].flatMap(w=>[900,860,821,820,800,780,760,740].map(h=>[w,h]))){
  await page.cdp("Emulation.setDeviceMetricsOverride",{width,height,deviceScaleFactor:1,mobile:false});
  await timeout(230);
  layout.push(await page.evaluate(getGeometry));
}
const edges=[];
const sample900=layout.find(r=>r.width===412&&r.height===900);
for(const offset of [-3,-2,-1,0,1,2,3]){
  const h=900+300-sample900.frameContent+offset;
  await page.cdp("Emulation.setDeviceMetricsOverride",{width:412,height:h,deviceScaleFactor:1,mobile:false});
  await timeout(120);
  edges.push(await page.evaluate(getGeometry));
}
await page.cdp("Emulation.setDeviceMetricsOverride",{width:412,height:860,deviceScaleFactor:1,mobile:false});
const flows=await page.evaluate(async()=>{
  const {store}=window.ddooby;
  const els=q=>document.querySelector(q);
  const sleep=()=>new Promise(r=>setTimeout(r,270));
  const action=(name,key)=>els(`[data-action="${name}"]${key||""}`);
  const left=els(".gleft"), right=els(".gright");
  els(".glist").scrollTop=160;
  const top=els(".glist").scrollTop;
  store.state.gems=0;store.state.gold=store.state.gold.constructor.of(3);store.state.stageKills=7;store.changed();
  await sleep();
  const stable={left:left===els(".gleft"),right:right===els(".gright"),scroll:els(".glist").scrollTop===top};
  const radio=els('.gfilter input[value="armor"]');
  radio.focus();
  radio.click();
  const button=action("equipbest");
  button.focus();
  const before= document.activeElement===button;
  await sleep();
  const focus={before,after:document.activeElement===button,actual:document.activeElement.value,filterReset:els(".glist").scrollTop===0};
  els(".glist").scrollTop=120;
  const savedScroll=els(".glist").scrollTop;
  action("gslot",'[data-slot="armor"]').click();
  const slotDetail=els("#modal .rname").textContent;
  const summonRule=els("#modal .rule")?.textContent;
  action("gearup",'[data-id="armor:3:3"]').click();
  await sleep();
  const upgraded=store.state.gear["armor:3:3"].level;
  action("gearlock",'[data-id="armor:3:3"]').click();
  const locked=store.state.gear["armor:3:3"].locked;
  els('#modal [data-action="close"]').click();
  await sleep();
  const scrollAfterUpgrade=els(".glist").scrollTop===savedScroll;
  action("upgradeall").click();
  const bulkSkip=store.state.gear["armor:3:3"].level===upgraded&&store.state.gear["armor:0:0"].level>1;
  await sleep();
  action("equipbest").click();
  const equippedBest={...store.state.equipped};
  await sleep();
  els('.glist [data-id="armor:2:3"]').click();
  els('#modal [data-action="equip"]').click();
  const equip=store.state.equipped.armor;
  await sleep();
  store.state.equipped.weapon=null;store.changed();
  await sleep();
  action("gslot",'[data-slot="weapon"]').click();
  await sleep();
  const vacantFilter=els('input[name="gear-type"]:checked').value;
  els('[data-tab="stats"]').click();
  await sleep();
  const leave=!els("#panel").classList.contains("pgear")&&getComputedStyle(els("#panel")).overflowY==="auto";
  els('[data-tab="gear"]').click();
  await sleep();
  const back=els("#panel").classList.contains("pgear")&&els('input[name="gear-type"]:checked').value===vacantFilter;
  const accessibility={legend:els(".gfilter legend").textContent,disabledSlots:[...document.querySelectorAll(".gslot.off")].map(x=>({role:x.getAttribute("role"),name:x.getAttribute("aria-label"),tab:x.tabIndex})),vacant:action("gslot",'[data-slot="weapon"]').getAttribute("aria-label")};
  store.state.gems=1000;store.changed();
  await sleep();
  action("draw",'[data-n="1"]').click();
  const draw1=document.querySelectorAll("#modal .draw .gear").length;
  els('#modal [data-action="close"]').click();
  await sleep();
  action("draw",'[data-n="10"]').click();
  const draw10=document.querySelectorAll("#modal .draw .gear").length;
  return {stable,focus,slotDetail,summonRule,upgraded,locked,scrollAfterUpgrade,bulkSkip,equippedBest,equip,vacantFilter,leave,back,accessibility,draw1,draw10};
});
await boot(412,860,true);
await page.click('.gfilter input[value="armor"]');
await page.waitForFunction(()=>document.querySelector('.glist [data-id="armor:3:3"] .gi.nofx'));
const fallback=await page.evaluate(()=>{
  function state(q){
    const box=document.querySelector(q+" .gi");
    const img=box.querySelector("img");
    return {src:img.getAttribute("src"),natural:img.naturalWidth,complete:img.complete,svg:getComputedStyle(box.querySelector(".gfb")).display,nofx:box.classList.contains("nofx")};
  }
  return {slot:state('.gslot[data-slot="armor"]'),card:state('.glist [data-id="armor:3:3"]')};
});
await boot(412,780);
const sharedTabs=[];
for(const tab of ["stats","skills","gear","quests","dungeon"]){
  await page.click(`#tabs [data-tab="${tab}"]`);
  await page.waitForFunction(tab=>document.querySelector(`#tabs [data-tab="${tab}"]`).classList.contains("on"),tab);
  sharedTabs.push(await page.evaluate(tab=>{
    const game=window.ddooby.game;
    const box=q=>document.querySelector(q).getBoundingClientRect();
    const stage=box("#stage-wrap"), canvas=box("#game canvas"), skills=box("#skillbar"), nav=box("#tabs");
    const cam=game.scene.getScene("battle").cameras.main;
    const footFraction=(300+(505-340)*cam.zoom)/600;
    return {tab,h:stage.height,canvasLeft:canvas.left,canvasRight:canvas.right,skillBottom:skills.bottom,navTop:nav.top,frontFootGap:skills.top-(canvas.top+canvas.height*footFraction),pageWidth:document.documentElement.scrollWidth};
  },tab));
}
const nodeFs=await import("node:fs/promises");
const baseline=await nodeFs.readFile("/private/tmp/gear-ui02-base-78f7ce1.css","utf8");
const otherTabs=[];
for(const [width,height] of [[412,780],[360,740]]){
  await page.cdp("Emulation.setDeviceMetricsOverride",{width,height,deviceScaleFactor:1,mobile:false});
  for(const tab of ["stats","skills","quests","dungeon"]){
    await page.click(`#tabs [data-tab="${tab}"]`);
    await page.waitForFunction(t=>document.querySelector(`#tabs [data-tab="${t}"]`).classList.contains("on"),tab);
    otherTabs.push(await page.evaluate(async({tab,baseline})=>{
      const wait=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      const query=q=>document.querySelector(q);
      const position=q=>{const r=query(q).getBoundingClientRect();return [r.x,r.y,r.width,r.height];};
      function read(){
        const p=query("#panel");p.scrollTop=10000;const scrolled=p.scrollTop;p.scrollTop=0;
        return {panel:position("#panel"),canvas:position("#game canvas"),scroll:[p.clientHeight,p.scrollHeight,scrolled],body:document.documentElement.scrollWidth};
      }
      const current=read();
      const link=[...document.querySelectorAll('link[rel="stylesheet"]')].find(x=>new URL(x.href).origin===location.origin);
      const style=document.createElement("style");
      style.textContent=baseline;
      document.head.append(style);
      link.disabled=true;
      await wait();
      const equal=JSON.stringify(current)===JSON.stringify(read());
      link.disabled=false;style.remove();await wait();
      return {tab,width:innerWidth,height:innerHeight,equal,current};
    },{tab,baseline}));
  }
}
console.log(JSON.stringify({layout,edges,flows,fallback,sharedTabs,otherTabs}));
