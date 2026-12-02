// Run with the project dev server on port 5180 and ego-browser nodejs -e.
const task = await taskSpace("ART-03b rereview Canvas and WebGL");
console.log({taskSpaceId:task.spaceId});
const page=task.page("p1");
await page.goto("http://127.0.0.1:5180/");
await page.waitForFunction(() => !!window.ddooby?.game.scene.getScene("battle")?.hero,undefined,{timeout:15000});
const out=await page.evaluate(async()=>{
  const {game,store}=window.ddooby;
  store.save=()=>{};
  const web=game.scene.getScene("battle");
  web.attackCd=Infinity;
  web.skillGap=Infinity;
  const wait=ms=>new Promise(r=>setTimeout(r,ms));
  const originalRandom=Math.random;
  function testRng(withEffect) {
    let index=0;
    const sequence=[.1,.2,.3];
    Math.random=()=>sequence[index++%sequence.length];
    try {
      const copy=new web.constructor();
      const first=copy.rng();
      if(withEffect) copy.fxRand();
      return [first,copy.rng()];
    } finally { Math.random=originalRandom; }
  }
  const rng={sameSource:web.rng===Math.random,withoutEffect:testRng(false),withEffect:testRng(true)};
  const host=document.createElement("div");
  host.style.position="fixed";
  host.style.left="-1000px";
  document.body.append(host);
  const canvasGame=new game.constructor({
    type:1,parent:host,width:720,height:600,
    scene:[game.scene.getScene("boot").constructor,web.constructor],
  });
  for(let i=0;i<100&&!canvasGame.scene.getScene("battle")?.hero;i++) await wait(80);
  const canvas=canvasGame.scene.getScene("battle");
  if(!canvas?.hero) throw new Error("Canvas battle boot did not finish");
  canvas.attackCd=Infinity;
  canvas.skillGap=Infinity;
  const combos=[
    ["ink","aura",0xb3001b],
    ...[0x1c1a22,0xc2182b,0x4a3a78].map(c=>["ink","sweep",c]),
    ...[0x1c1a22,0x403331,0x223b40,0x312f47,0x492e3d].map(c=>["ink","splash",c]),
    ...[0x2f8f86,0x1c1a22,0xd9a441,0xffffff].map(c=>["cut",undefined,c]),
  ];
  const keys=scene=>scene.textures.getTextureKeys().filter(k=>/^(ink|cut)-/.test(k)).sort();
  for(let i=0;i<5;i++) for (const args of combos) {
    web.tinted(...args);
    canvas.tinted(...args);
  }
  const canvasColors=[];
  for(const args of combos) {
    const t=canvas.tinted(...args);
    const buffer=canvas.textures.get(t.key).getContext();
    const {width,height}=buffer.canvas;
    const pixels=buffer.getImageData(0,0,width,height).data;
    let found;
    for(let i=0;i<pixels.length;i+=4) if(pixels[i+3]===255){found=(pixels[i]<<16)|(pixels[i+1]<<8)|pixels[i+2];break;}
    canvasColors.push({key:t.key,actual:found,expected:args[2]});
  }
  const origin=web.tinted("ink","aura",0xb3001b);
  const snapshot={rng,webRenderer:game.renderer.type,canvasRenderer:canvasGame.renderer.type,
    webKeys:keys(web),canvasKeys:keys(canvas),canvasAura:canvas.rageAura.texture.key,origin,canvasColors};
  store.state.skillLevels.slash=1;
  store.changed();
  const trails=[];
  for(const [name,scene] of [["web",web],["canvas",canvas]]) {
    scene.clearEnemies();
    scene.spawnEnemy(false,0,1);
    const e=scene.enemies.at(-1);
    e.root.x=scene.stopX(e);e.hp=e.maxHp=e.hp.constructor.of(1e20);
    scene.sideTimer[1]=Infinity;
    const samples=[];
    const release=scene.fx.release.bind(scene.fx);
    scene.fx.release=img=>{
      if(img.depth===15) samples.push({alpha:img.alpha,key:img.texture.key});
      release(img);
    };
    const cast=scene.castSkill("slash");
    await wait(1900);
    trails.push({name,cast,samples,live:scene.fx.live.size});
  }
  canvasGame.destroy(true);
  return {...snapshot,trails};
});
console.log(JSON.stringify(out));
if(out.webKeys.length!==0||out.canvasKeys.length!==13||out.canvasColors.some(t=>t.actual!==t.expected)||
   out.trails.some(t=>!t.cast||t.live!==0||t.samples.length!==3||t.samples.some(s=>s.alpha!==0))){
  throw new Error("Renderer or effect assertions failed");
}
