const task = await taskSpace("ACT-A5a independent QA");
const page = task.page("p1");
await page.cdp("Emulation.setDeviceMetricsOverride", {width:360,height:780,deviceScaleFactor:1,mobile:true});
await page.goto("http://127.0.0.1:5180/");
await page.waitForFunction(() => !!window.ddooby?.store, undefined, {timeout:15000});
if (await page.evaluate(() => !!document.querySelector("#modal.open [data-action=claim]"))) await page.click("#modal [data-action=claim]");
const result = await page.evaluate(async () => {
  const {store}=window.ddooby;
  const {deserialize,serialize}=await import("/src/core/state.ts");
  const {heroStats,combatPower,rollDodge}=await import("/src/core/formulas.ts");
  const {upgradeStat}=await import("/src/core/actions.ts");
  const wait=(ms=100)=>new Promise(r=>setTimeout(r,ms));
  store.save=()=>{};
  const previous=s=>{const h=heroStats(s);return h.atk.mul(h.aspd*(1+h.critRate*(h.critDmg-1))*(1+h.multiShot)).mul(h.maxHp.constructor.fromLog10(h.maxHp.log10()/2));};
  const zero=Array.from({length:100},(_,i)=>{
    const s=deserialize(JSON.stringify({statLevels:{atk:i*10,hp:i*100,aspd:i,critRate:i*2,critDmg:i*3,multiShot:i*2}}));
    const h=heroStats(s);return h.dodge===0 && JSON.stringify(previous(s))===JSON.stringify(combatPower(h));
  }).filter(Boolean).length;
  const old=deserialize('{"statLevels":{"atk":5}}');
  const saves=[['valid','118'],['negative','-5'],['fraction','1.5'],['overflow','1e309'],['string','"10"'],['nonnumeric','"oops"']].map(([kind,v])=>{
    const s=deserialize('{"statLevels":{"dodge":'+v+'}}');
    s.bestStage=10;s.gold=store.state.gold.constructor.of(1e12);
    const before={level:String(s.statLevels.dodge),rate:String(heroStats(s).dodge),power:combatPower(heroStats(s)).format()};
    let buy;
    try {buy=upgradeStat(s,"dodge",1);} catch(e) {buy=String(e);}
    return {kind,before,buy:String(buy),after:String(s.statLevels.dodge),gold:s.gold.format(),roundtrip:String(deserialize(serialize(s)).statLevels.dodge)};
  });
  const h=heroStats(old);
  const roll=[0,.299999,.3,.5].map(v=>[v,rollDodge({...h,dodge:.3},()=>v)]);
  const corruptPower=combatPower({...h,dodge:NaN}).format();
  store.state.gold=store.state.gold.constructor.of(1e12);
  store.state.bestStage=9;store.state.statLevels.dodge=0;store.changed();await wait();
  const panel=document.querySelector("#panel");
  const row=()=>[...panel.querySelectorAll(".row")].find(e=>e.querySelector(".meta b")?.textContent==="회피");
  const btn=id=>panel.querySelector(`[data-action="stat"][data-id="${id}"]`);
  const state=()=>({row:row()?.innerText,rows:panel.querySelectorAll(".row").length,innerWidth,
    panelWidths:[panel.clientWidth,panel.scrollWidth],body:document.documentElement.scrollWidth,
    symbols:document.querySelectorAll("#i-dodge").length,ref:row()?.querySelector("use")?.getAttribute("href")});
  const locked=state();
  store.state.bestStage=10;store.changed();await wait();
  const unlocked=state();
  btn("dodge").click();await wait();
  const afterTap=state();
  panel.querySelector('[data-mode="10"]').click();await wait();
  btn("atk").click();await wait();
  const atk=store.state.statLevels.atk;
  panel.querySelector('[data-mode="1"]').click();await wait();
  const before=store.state.statLevels.dodge;
  btn("dodge").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}));
  await wait(730);
  panel.dispatchEvent(new PointerEvent("pointerup",{bubbles:true}));
  const held=store.state.statLevels.dodge-before;
  btn("dodge").click();await wait();
  const release=store.state.statLevels.dodge-before;
  panel.querySelector('[data-mode="max"]').click();await wait();
  btn("dodge").click();await wait();
  return {zero,saves,roll,corruptPower,locked,unlocked,afterTap,atk,held,release,max:store.state.statLevels.dodge,maxDisabled:btn("dodge").disabled,final:state()};
});
console.log(JSON.stringify(result));
await task.finish({keep:[]});
