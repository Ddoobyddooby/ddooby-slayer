// Run with Vite dev on 5180, production preview on 5183, and ego-browser nodejs -e.
const existing=(await listTaskSpaces()).find(space=>space.name==="GEAR-ART-02 independent QA"&&space.ownership==="agent");
const task=await taskSpace(existing?.id??"GEAR-ART-02 independent QA");
console.log({taskSpaceId:task.spaceId});
const page=task.page("p1");
await page.cdp("Network.enable");
await page.cdp("Network.setBlockedURLs",{urls:[]});
const ready=()=>page.waitForFunction(()=>!!window.ddooby?.game.scene.getScene("battle")?.hero,undefined,{timeout:15000});
const fixture=()=>page.evaluate(async()=>{
  const {game,store}=window.ddooby;
  store.save=()=>{};
  const {newGame}=await import("/src/core/state.ts");
  store.state=newGame();
  store.state.gems=10000;
  for(const type of ["weapon","armor"])for(let rarity=0;rarity<5;rarity++)for(let tier=0;tier<4;tier++) {
    store.state.gear[[type,rarity,tier].join(":")]={level:20,copies:12,locked:type==="weapon"&&tier===3};
  }
  store.state.equipped.weapon="weapon:4:3";
  store.state.equipped.armor="armor:4:3";
  game.scene.getScene("battle").attackCd=Infinity;
  store.changed();
});
const dismissIdle=async()=>{
  if(await page.evaluate(()=>!!document.querySelector("#modal.open [data-action=claim]"))) await page.click("#modal [data-action=claim]");
};
const gear=async()=>{
  await page.click("#tabs [data-tab=gear]");
  await page.waitForFunction(()=>document.querySelectorAll("#panel .ggrid .gear").length===40);
};
for(const width of [360,412]) {
  await page.cdp("Emulation.setDeviceMetricsOverride",{width,height:860,deviceScaleFactor:1,mobile:false});
  await page.goto("http://127.0.0.1:5180/");
  await ready(); await fixture(); await dismissIdle(); await gear();
  await page.waitForFunction(()=>[...document.querySelectorAll('#panel .gear img')].every(im=>im.complete&&im.naturalWidth===192));
  const data=await page.evaluate(async()=>{
    const {store}=window.ddooby;
    const selected=document.querySelector('#panel .gear[data-id="weapon:4:3"]');
    const first=selected.querySelector("img");
    const overlaps=(a,b)=>a.x<b.right&&a.right>b.x&&a.y<b.bottom&&a.bottom>b.y;
    const boxes=(card,css)=>card.querySelector(css).getBoundingClientRect();
    const pills=[...document.querySelectorAll("#panel .gear")].map(card=>{
      const css=[".gt",".gs",".geq",".gl",".gc",".glk"].filter(q=>card.querySelector(q));
      const pairs=css.flatMap((a,i)=>css.slice(i+1).filter(b=>overlaps(boxes(card,a),boxes(card,b))).map(b=>a+"/"+b));
      return [card.dataset.id,pairs];
    }).filter(pair=>pair[1].length);
    const strokeCounts=[0,1,2,3].map(t=>[...document.querySelectorAll(`#panel .gear[data-id="weapon:4:${t}"] .gs i`)].filter(x=>getComputedStyle(x).display!=="none").length);
    const settle=()=>new Promise(r=>setTimeout(r,270));
    store.state.gold=store.state.gold.constructor.of(99);
    store.changed();
    await settle();
    const keptImage=first===document.querySelector('#panel .gear[data-id="weapon:4:3"] img');
    store.state.gear["weapon:4:3"].copies=99999999;
    store.changed();
    await settle();
    const row=document.querySelector('#panel .gear[data-id="weapon:4:3"]');
    return {width:innerWidth,documentWidth:document.documentElement.scrollWidth,
      assets:new Set([...document.querySelectorAll("#panel .gear img")].map(im=>im.src)).size,
      normalBadgeIntersections:pills,strokeCounts,keptImage,longCountOverlap:overlaps(boxes(row,".gl"),boxes(row,".gc")),
      longCountText:row.querySelector(".gc").textContent};
  });
  const ax=[];
  if(width===360){
    const {root}=await page.cdp("DOM.getDocument");
    for(const id of ["armor:2:3","armor:3:3"]){
      const {nodeId}=await page.cdp("DOM.querySelector",{nodeId:root.nodeId,selector:`#panel .gear[data-id="${id}"]`});
      const {nodes}=await page.cdp("Accessibility.getPartialAXTree",{nodeId,fetchRelatives:false});
      ax.push({id,role:nodes[0].role.value,name:nodes[0].name.value});
    }
  }
  await page.click('#panel .gear[data-id="armor:3:3"]');
  await page.waitForSelector("#modal.open .rname");
  const detail=await page.evaluate(()=>({title:document.querySelector("#modal .rname").textContent,tag:document.querySelector("#modal .rtag").textContent,image:document.querySelector("#modal .gear img").naturalWidth}));
  await page.click("#modal [data-action=close]");
  await page.evaluate(()=>{
    const values=[0.9,0.997,0.99];
    let step=0;
    const old=Math.random;
    const onClick=()=>{Math.random=()=>values[step++%values.length]; setTimeout(()=>{Math.random=old;},0);};
    document.querySelector("#panel [data-action=draw][data-n='10']").addEventListener("click",onClick,{once:true});
  });
  await page.click("#panel [data-action=draw][data-n='10']");
  await page.waitForFunction(()=>document.querySelectorAll("#modal.open .draw .pop").length===10);
  await new Promise(r=>setTimeout(r,1000));
  const draw=await page.evaluate(()=>{
    const g=document.querySelector("#modal .draw"), card=document.querySelector("#modal .card");
    const r=card.getBoundingClientRect();
    return {count:g.children.length,names:[...g.querySelectorAll("small")].map(n=>n.textContent),
      textOverflows:[...g.querySelectorAll("small")].filter(n=>n.scrollWidth>n.clientWidth).length,
      card:[Math.round(r.x),Math.round(r.y),Math.round(r.right),Math.round(r.bottom)]};
  });
  console.log(JSON.stringify({data,ax,detail,draw}));
}
await page.cdp("Network.enable");
await page.cdp("Network.setCacheDisabled",{cacheDisabled:true});
await page.cdp("Network.setBlockedURLs",{urls:["*127.0.0.1:5183/assets/armor-r3-*.webp"]});
await page.goto("http://127.0.0.1:5183/");
await ready();
await page.evaluate(()=>{
  const {game,store}=window.ddooby;
  store.save=()=>{};
  store.state.gear["armor:3:3"]={level:20,copies:12,locked:false};
  game.scene.getScene("battle").attackCd=Infinity;
  store.changed();
});
await dismissIdle();
await page.click("#tabs [data-tab=gear]");
const broken='#panel .gear[data-id="armor:3:3"]';
await page.waitForFunction(q=>document.querySelector(q+" img")?.complete,broken);
const failure=await page.evaluate(q=>{
  const b=document.querySelector(q);
  const i=b.querySelector("img");
  return {naturalWidth:i.naturalWidth,complete:i.complete,alt:i.alt,iconFallback:!!b.querySelector(".gi svg"),cardWidth:b.offsetWidth,cardHeight:b.offsetHeight};
},broken);
await page.click(broken);
await page.waitForSelector("#modal.open .rname");
const title=await page.evaluate(()=>document.querySelector("#modal .rname").textContent);
console.log(JSON.stringify({failure,title}));
