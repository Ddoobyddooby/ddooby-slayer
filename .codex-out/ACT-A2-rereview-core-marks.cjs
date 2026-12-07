// ACT-A2 copy: the fake hero also runs frame marks on the mocked clock; times compared to 1e-6ms (float noise).
// Run from the project root with Node. Uses git objects and an isolated copy of the baseline core.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const vm=require('node:vm');
const {execFileSync}=require('node:child_process');
const esbuild=require('esbuild');
const base='19cd997';
const sourceAt=file=>execFileSync('git',['show',`${base}:${file}`],{encoding:'utf8'});
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'wpn-review-'));
function evaluate(code,bindings={}){
  const module={exports:{}};
  vm.runInNewContext(code,{module,exports:module.exports,require,...bindings});
  return module.exports;
}
function core(root){
  const contents=['state','actions','formulas','balance','bignum'].map(n=>`export * from "./src/core/${n}";`).join('\n');
  return evaluate(esbuild.buildSync({stdin:{contents,resolveDir:root},bundle:true,write:false,platform:'node',format:'cjs'}).outputFiles[0].text);
}
fs.mkdirSync(path.join(tmp,'src/core'),{recursive:true});
for(const file of execFileSync('git',['ls-tree','-r','--name-only',base,'src/core'],{encoding:'utf8'}).trim().split('\n')){
  fs.writeFileSync(path.join(tmp,file),sourceAt(file));
}
try{
  const old=core(tmp), now=core(process.cwd());
  const save=old.newGame(1700000000000);
  const expectGear={};
  for(const type of ['weapon','armor'])for(let r=0;r<5;r++)for(let tier=0;tier<4;tier++){
    const from=old.gearId({type,rarity:r,tier});
    const dst=type==='weapon'?`weapon:${r===4?'staff':'sword'}:${r}:${tier}`:from;
    const value={level:1+r+tier,copies:13+r+tier,...(tier===3?{locked:true}:{})};
    save.gear[from]=value;expectGear[dst]=value;
  }
  save.equipped={weapon:'weapon:4:3',armor:'armor:2:1'};
  const raw=old.serialize(save);
  const restored=now.deserialize(raw,1700000000000);
  assert.deepEqual(JSON.parse(JSON.stringify(restored.gear)),expectGear);
  assert.equal(restored.equipped.weapon,'weapon:staff:4:3');
  assert.equal(restored.equipped.armor,'armor:2:1');
  assert.equal(now.serialize(now.deserialize(now.serialize(restored),1700000000000)),now.serialize(restored));
  for(const type of ['weapon','armor'])assert.equal(now.gearBonus(restored,type),old.gearBonus(save,type));
  const make=(pairs,eq)=>now.deserialize(JSON.stringify({...JSON.parse(raw),gear:Object.fromEntries(pairs),equipped:{weapon:eq}}),1700000000000);
  const pairs=[['weapon:1:1',{level:3,copies:99,locked:true}],['weapon:sword:1:1',{level:4,copies:2}],['weapon:bow:2:1',{level:20,copies:100}],['armor:8:0',{level:20,copies:100}]];
  const a=make(pairs,'weapon:1:1'),b=make([...pairs].reverse(),'weapon:sword:1:1');
  assert.equal(now.serialize(a),now.serialize(b));
  assert.deepEqual(JSON.parse(JSON.stringify(a.gear)),{'weapon:sword:1:1':{level:4,copies:2,locked:true}});
  const paddedRaw=JSON.stringify({...JSON.parse(raw),gear:{'weapon:04:1':{level:7,copies:3,locked:true}},equipped:{weapon:'weapon:04:1'}});
  const paddedOld=old.deserialize(paddedRaw,1700000000000);
  const paddedNow=now.deserialize(paddedRaw,1700000000000);
  assert.equal(old.parseGearId(paddedOld.equipped.weapon).rarity,4);
  assert.equal(paddedNow.equipped.weapon,'weapon:staff:4:1');
  assert.equal(now.equippedWeaponRarity(paddedNow),4);

  const rng=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const drawStats={family:[0,0,0],rarity:[0,0,0,0,0],type:[0,0]};
  let hash='';
  for(let iteration=0;iteration<2;iteration++){
    const rand=rng(123456), result=[];
    for(let i=0;i<100000;i++){
      const k=now.rollGear(rand);
      if(iteration===0){
        drawStats.type[Number(k.type==='armor')]++;
        drawStats.rarity[k.rarity]++;
        if(k.type==='weapon')drawStats.family[now.WEAPON_FAMILIES.indexOf(k.family)]++;
      }
      if(i<100)result.push(now.gearId(k));
    }
    if(iteration===0)hash=JSON.stringify(result);else assert.equal(JSON.stringify(result),hash);
  }

  const sceneFile='src/scenes/BattleScene.ts';
  const fakeSwings=[[{},{},{}],[{},{},{}],[{},{},{}]];
  function attack(source,api,family,aspd,crit,multi){
    const store={state:{},stats:()=>({atk:api.Big.of(40),aspd,critRate:crit,critDmg:2,multiShot:multi})};
    const body=source.replace(/^import\b[\s\S]*?;\s*$/gm,'');
    const {BattleScene}=evaluate(esbuild.transformSync(body,{loader:'ts',format:'cjs'}).code,{
      ...api, store, Phaser:{Scene:class{},Math:{Clamp:(n,a,b)=>Math.min(b,Math.max(a,n))}}, placeFor:()=>({}),
      HERO_SWINGS:fakeSwings,FAMILY_SWINGS:{sword:fakeSwings,staff:fakeSwings,claw:fakeSwings},
      FAMILY_WEAPON:{sword:'sword',staff:'staff',claw:'claw'},
      HEAVY_MOVES:Object.fromEntries(['jump','kick','rise','thrust'].map(m=>[m,fakeSwings[0]]))
    });
    const scene=new BattleScene();
    scene.rng=()=>.4;
    scene.equippedLook=()=>({family,rarity:2});
    const queue=[];let time=0;const hits=[];const motions=[];
    scene.hero={root:{x:360},setWeapon(){},setFacing(){},setGlow(){},freeze(){},play(frames){motions.push(frames.map(([,ms])=>ms));let st=0;for(const [,ms,mark] of frames){const d=Math.max(1,ms);if(mark)queue.push({at:time+st+(mark.at??d),run:mark.cb});st+=d;}},after(ms,cb){queue.push({at:time+ms,run:cb});}};
    scene.time={delayedCall(delay,run){queue.push({at:time+delay,run});}};
    scene.tweens={add(t){if(t.targets===scene.hero.root&&typeof t.x==='number')t.targets.x=t.x;}};
    scene.dust={explode(){}};scene.cameras={main:{shake(){}}};
    for(const name of ['resetHeroBody','heroSquash','glint','speedLines','smokePuff','cutLine','familyMark','punch','returnHome'])scene[name]=()=>{};
    const enemy=(id,x)=>({id,root:{x,y:500},laneY:500,side:x>360?1:-1,scale:1,hp:api.Big.of(1e9)});
    scene.enemies=[enemy('right',450),enemy('left',240)];
    scene.damageEnemy=(e,dmg,kind,_,fx)=>hits.push({at:time,id:e.id,dmg:dmg.format(),kind,fx:JSON.stringify(fx),heroX:scene.hero.root.x});
    scene.heroAttack(scene.enemies[0]);
    while(queue.length){queue.sort((a,b)=>a.at-b.at);const next=queue.shift();time=next.at;next.run();}
    return {hits,motions};
  }
  const oldScene=sourceAt(sceneFile), currentScene=fs.readFileSync(sceneFile,'utf8');
  let cases=0,sample;
  for(const aspd of [1,3])for(const crit of [0,1])for(const multi of [0,1]){
    const expected=attack(oldScene,old,'sword',aspd,crit,multi);
    sample=expected;
    for(const family of now.WEAPON_FAMILIES){
      const actual=attack(currentScene,now,family,aspd,crit,multi);
      const rd=(k,v)=>typeof v==='number'?Math.round(v*1e6)/1e6:v;assert.equal(JSON.stringify(actual,rd),JSON.stringify(expected,rd));
      cases++;
    }
  }
  console.log(JSON.stringify({legacyCount:Object.keys(restored.gear).length,paddedLegacy:[paddedOld.equipped.weapon,paddedNow.equipped.weapon],drawStats,timingCases:cases,sample}));
}finally{fs.rmSync(tmp,{recursive:true,force:true});}
