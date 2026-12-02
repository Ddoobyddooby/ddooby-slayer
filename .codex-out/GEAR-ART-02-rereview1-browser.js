// Run with the production preview on port 5183 and ego-browser nodejs -e.
const task=await taskSpace("GEAR-ART-02 rereview 1");
console.log({taskSpaceId:task.spaceId});
const page=task.page("p1");
await page.cdp("Emulation.setDeviceMetricsOverride",{width:412,height:860,deviceScaleFactor:1,mobile:false});
await page.cdp("Network.enable");
await page.cdp("Network.setCacheDisabled",{cacheDisabled:true});
await page.cdp("Page.addScriptToEvaluateOnNewDocument",{source:`
  window.qaGearErrorRegistrations=0;
  const original=EventTarget.prototype.addEventListener;
  EventTarget.prototype.addEventListener=function(type, listener, options){
    if(this===document&&type==="error"&&options===true&&String(listener).includes(".gear .gi")) window.qaGearErrorRegistrations++;
    return original.call(this,type,listener,options);
  };
`});
const pageURL="http://127.0.0.1:5183/";
const gearSel=id=>`#panel .gear[data-id="${id}"]`;
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const summary=[];
for(const blocked of [false,true]){
  await page.cdp("Network.setBlockedURLs",{urls:blocked?["*127.0.0.1:5183/assets/armor-r3-*.webp"]:[]});
  await page.goto(pageURL);
  await page.waitForFunction(()=>!!window.ddooby?.game.scene.getScene("battle")?.hero,undefined,{timeout:12000});
  await page.evaluate(()=>{
    const {game,store}=window.ddooby;
    store.save=()=>{};
    const scene=game.scene.getScene("battle");
    scene.attackCd=Infinity;scene.skillGap=Infinity;
    store.state.gems=1000;
    store.state.gear={"armor:2:3":{level:20,copies:12,locked:false},"armor:3:3":{level:20,copies:12,locked:true}};
    store.state.equipped.armor="armor:3:3";
    store.changed();
  });
  if(await page.evaluate(()=>!!document.querySelector("#modal.open [data-action=claim]"))) await page.click("#modal [data-action=claim]");
  await page.click("#tabs [data-tab=gear]");
  const selector=gearSel("armor:3:3");
  await page.waitForFunction(({selector,blocked})=>{
    const icon=document.querySelector(selector+" .gi");
    return icon?.querySelector("img").complete&&icon.classList.contains("nofx")===blocked;
  },{selector,blocked});
  const {root}=await page.cdp("DOM.getDocument");
  const names=[];
  for(const id of ["armor:2:3","armor:3:3"]){
    const {nodeId}=await page.cdp("DOM.querySelector",{nodeId:root.nodeId,selector:gearSel(id)});
    const {nodes}=await page.cdp("Accessibility.getPartialAXTree",{nodeId,fetchRelatives:false});
    names.push(nodes[0].name.value);
  }
  const card=await page.evaluate(selector=>{
    const wrapper=document.querySelector(selector+" .gi");
    const im=wrapper.querySelector("img");
    const svg=wrapper.querySelector(".gfb");
    return {imWidth:im.naturalWidth,imRect:im.getBoundingClientRect().width,imDisplay:getComputedStyle(im).display,alt:im.alt,
      svgDisplay:getComputedStyle(svg).display,icon:svg.querySelector("use").getAttribute("href"),registrations:window.qaGearErrorRegistrations};
  },selector);
  const swaps=await page.evaluate(async selector=>{
    const {store}=window.ddooby;
    const sleep=()=>new Promise(r=>setTimeout(r,325));
    const result=[];
    for(const gems of [0,1000,0]){
      let node=document.querySelector(selector);
      node.focus();
      store.state.gems=gems;
      store.changed();
      await sleep();
      const next=document.querySelector(selector);
      result.push({gems,same:node===next,focus:document.activeElement===next,fallback:next.querySelector(".gi").classList.contains("nofx")});
    }
    const other=document.querySelector(".skill-slot img");
    other.dispatchEvent(new Event("error"));
    return {result,unrelatedAffected:other.parentElement.classList.contains("nofx")};
  },selector);
  await page.click(selector);
  await page.waitForFunction(blocked=>document.querySelector("#modal.open .detail .gi")?.classList.contains("nofx")===blocked,blocked);
  const detail=await page.evaluate(()=>getComputedStyle(document.querySelector("#modal .detail .gfb")).display);
  await page.click("#modal [data-action=close]");
  await page.evaluate(()=>{window.ddooby.store.state.gems=1000;window.ddooby.store.changed();});
  await page.waitForFunction(()=>!document.querySelector("#panel [data-action=draw][data-n='10']").classList.contains("off"));
  await page.evaluate(()=>{
    const draws=[0.9,0.98,0.99]; let i=0;
    document.querySelector("#panel [data-action=draw][data-n='10']").addEventListener("click",()=>{
      const old=Math.random;Math.random=()=>draws[i++%3];setTimeout(()=>{Math.random=old;},0);
    },{once:true});
  });
  await page.click("#panel [data-action=draw][data-n='10']");
  await page.waitForFunction(()=>document.querySelectorAll("#modal.open .draw .gi img").length===10);
  await wait(500);
  const draw=await page.evaluate(()=>({cards:document.querySelectorAll("#modal .draw .gear").length,
    fallbacks:document.querySelectorAll("#modal .draw .gi.nofx").length,names:[...new Set([...document.querySelectorAll("#modal .draw small")].map(n=>n.textContent))]}));
  summary.push({blocked,names,card,swaps,detail,draw});
}
console.log(JSON.stringify(summary));
