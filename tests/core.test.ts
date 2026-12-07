import { describe, expect, it } from 'vitest';
import { Big } from '../src/core/bignum';
import { BOSS_PATTERNS, ENEMY_KINDS, GEAR, GEAR_BASE_NAMES, HERO, IDLE, STAGE, STATS, WEAPON_FAMILIES, gearName } from '../src/core/balance';
import {
  bossFailed,
  bossKilled,
  bossReady,
  claimIdle,
  drawGear,
  equipBest,
  equipGear,
  rollGear,
  grantIdle,
  heroDied,
  learnSkill,
  levelUpGear,
  mobKilled,
  canUpgradeAnyGear,
  tickPassive,
  toggleGearLock,
  upgradeAllGear,
  upgradeStat,
} from '../src/core/actions';
import {
  bossPatternsAt,
  shouldEnrage,
  summonCount,
  waveKinds,
  affordableLevels,
  heroStats,
  idleReward,
  passiveGoldPerSec,
  combatPower,
  heroStats as heroStatsOf,
  rollAttack,
  rollDodge,
  statDef,
  stageInfo,
  statCost,
  statCostN,
} from '../src/core/formulas';
import { deserialize, equippedWeaponFamily, equippedWeaponRarity, gearId, newGame, parseGearId, serialize, tryParseGearId } from '../src/core/state';

const mulberry32 = (a: number) => () => {
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const seq = (...vals: number[]) => {
  let i = 0;
  return () => vals[i++ % vals.length];
};

describe('stat upgrades', () => {
  it('geometric cost sum matches per-level sum', () => {
    let sum = Big.ZERO;
    for (let l = 10; l < 25; l++) sum = sum.add(statCost('atk', l));
    expect(statCostN('atk', 10, 15).ratio(sum)).toBeCloseTo(1, 6);
  });

  it('affordableLevels never overspends', () => {
    for (const gold of [5, 6, 100, 12345, 1e9]) {
      const n = affordableLevels('atk', 3, Big.of(gold));
      if (n > 0) expect(statCostN('atk', 3, n).lte(Big.of(gold))).toBe(true);
      expect(statCostN('atk', 3, n + 1).gte(Big.of(gold))).toBe(true);
    }
  });

  it('upgradeStat spends gold and respects unlock stage', () => {
    const s = newGame(0);
    s.gold = Big.of(1000);
    expect(upgradeStat(s, 'aspd', 1)).toBe(0); // locked until stage 5
    const bought = upgradeStat(s, 'atk', Infinity);
    expect(bought).toBeGreaterThan(0);
    expect(s.statLevels.atk).toBe(bought);
    expect(s.gold.gte(Big.ZERO)).toBe(true);
    expect(s.gold.cmp(statCost('atk', bought))).toBe(-1);
  });

  it('respects max level', () => {
    const s = newGame(0);
    s.bestStage = 99;
    s.statLevels.aspd = 199;
    s.gold = Big.fromLog10(100);
    expect(upgradeStat(s, 'aspd', Infinity)).toBe(1);
    expect(upgradeStat(s, 'aspd', Infinity)).toBe(0);
  });
});

describe('combat', () => {
  it('crit multiplies damage, multishot adds a hit', () => {
    const s = newGame(0);
    s.statLevels.multiShot = 1000; // 100%
    const h = heroStats(s);
    const crit = rollAttack(h, seq(0, 0));
    expect(crit.crit).toBe(true);
    expect(crit.damage.ratio(h.atk)).toBeCloseTo(h.critDmg);
    expect(crit.hits).toBe(2);
    const normal = rollAttack({ ...h, multiShot: 0 }, seq(0.99, 0.5));
    expect(normal.crit).toBe(false);
    expect(normal.hits).toBe(1);
  });

  it('gear bonuses raise attack and hp', () => {
    const s = newGame(0);
    const before = heroStats(s);
    s.gems = 10_000;
    drawGear(s, 10, seq(0.1, 0.99, 0.5, 0.9, 0.2, 0.3));
    const after = heroStats(s);
    expect(after.atk.gte(before.atk)).toBe(true);
    expect(after.maxHp.gte(before.maxHp)).toBe(true);
    expect(after.atk.cmp(before.atk) + after.maxHp.cmp(before.maxHp)).toBeGreaterThan(0);
  });
});

describe('gear', () => {
  it('duplicates become copies and level up gear', () => {
    const s = newGame(0);
    s.gems = GEAR.drawCostGem * 3;
    const rng = seq(0.1, 0.1, 0.1); // weapon, common, tier 0 every time
    drawGear(s, 1, rng);
    drawGear(s, 1, rng);
    drawGear(s, 1, rng);
    const id = 'weapon:sword:0:0';
    expect(s.gear[id]).toEqual({ level: 1, copies: 2 });
    expect(s.equipped.weapon).toBe(id);
    expect(levelUpGear(s, id)).toBe(true); // costs 1 copy
    expect(s.gear[id]).toEqual({ level: 2, copies: 1 });
    expect(levelUpGear(s, id)).toBe(false); // needs 2 copies
    expect(drawGear(s, 1, rng)).toBeNull(); // out of gems
  });
});

describe('bulk gear upgrade and lock (GEAR-01)', () => {
  // level L → L+1 costs L copies, so 1→2→3→4 needs 1+2+3 = 6 copies
  it('levels up repeatedly and spends exactly the copies used', () => {
    const s = newGame(0);
    s.gear['weapon:sword:0:0'] = { level: 1, copies: 7 };
    expect(canUpgradeAnyGear(s)).toBe(true);
    expect(upgradeAllGear(s)).toEqual({ items: 1, levels: 3 });
    expect(s.gear['weapon:sword:0:0']).toEqual({ level: 4, copies: 1 });
    expect(canUpgradeAnyGear(s)).toBe(false);
  });

  it('skips locked gear and reports 0 when nothing can be upgraded', () => {
    const s = newGame(0);
    s.gear['weapon:sword:0:0'] = { level: 1, copies: 5 };
    s.gear['armor:1:2'] = { level: 1, copies: 1 };
    expect(toggleGearLock(s, 'weapon:sword:0:0')).toBe(true);
    expect(upgradeAllGear(s)).toEqual({ items: 1, levels: 1 });
    expect(s.gear['weapon:sword:0:0']).toMatchObject({ level: 1, copies: 5, locked: true });
    expect(s.gear['armor:1:2']).toMatchObject({ level: 2, copies: 0 });
    expect(upgradeAllGear(s)).toEqual({ items: 0, levels: 0 });
    expect(canUpgradeAnyGear(s)).toBe(false);
    expect(levelUpGear(s, 'weapon:sword:0:0')).toBe(true); // single upgrade ignores the lock
  });

  it('stops at the max level and never touches equipment', () => {
    const s = newGame(0);
    s.gear['weapon:sword:3:0'] = { level: GEAR.maxLevel - 1, copies: 1000 };
    s.equipped.weapon = null;
    const before = 1000 - (GEAR.maxLevel - 1);
    expect(upgradeAllGear(s)).toEqual({ items: 1, levels: 1 });
    expect(s.gear['weapon:sword:3:0']).toEqual({ level: GEAR.maxLevel, copies: before });
    expect(canUpgradeAnyGear(s)).toBe(false);
    expect(s.equipped.weapon).toBeNull();
  });

  it('lock toggles back and forth, only for owned gear', () => {
    const s = newGame(0);
    s.gear['weapon:sword:0:0'] = { level: 1, copies: 0 };
    expect(toggleGearLock(s, 'weapon:sword:0:0')).toBe(true);
    expect(toggleGearLock(s, 'weapon:sword:0:0')).toBe(false);
    expect(toggleGearLock(s, 'armor:4:3')).toBe(false); // not owned
    expect(s.gear['armor:4:3']).toBeUndefined();
  });

  it('old saves without the lock flag load as unlocked; the flag survives a round trip', () => {
    const old = deserialize('{"gear":{"weapon:sword:0:0":{"level":2,"copies":3}}}');
    expect(old.gear['weapon:sword:0:0'].locked).toBeUndefined();
    expect(upgradeAllGear(old)).toEqual({ items: 1, levels: 1 });
    toggleGearLock(old, 'weapon:sword:0:0');
    expect(deserialize(serialize(old)).gear['weapon:sword:0:0'].locked).toBe(true);
  });

  it('corrupt gear entries load repaired and never upgrade for free or hang (GEAR-01 fix1)', () => {
    const s = deserialize(
      JSON.stringify({
        gear: {
          'weapon:sword:0:0': { level: 1, copies: 1 },
          'armor:1:2': { level: 1 }, // copies missing
          'weapon:sword:2:1': { level: -1e20, copies: 1 },
          'armor:0:1': { level: 1e30, copies: 5 },
          'weapon:sword:3:0': { level: 2, copies: -4, locked: 'yes' },
          'armor:3:1': { level: 1, copies: null },
          'weapon:sword:1:1': 7,
        },
      }),
    );
    for (const g of Object.values(s.gear)) {
      expect(Number.isInteger(g.level) && g.level >= 1 && g.level <= GEAR.maxLevel).toBe(true);
      expect(Number.isInteger(g.copies) && g.copies >= 0).toBe(true);
    }
    expect(s.gear['weapon:sword:1:1']).toBeUndefined();
    expect(s.gear['weapon:sword:3:0'].locked).toBeUndefined();
    const r = upgradeAllGear(s);
    expect(r).toEqual({ items: 2, levels: 2 }); // weapon:sword:0:0 and the repaired weapon:sword:2:1 (each pays its own 1 copy)
    expect(s.gear['weapon:sword:0:0']).toMatchObject({ level: 2, copies: 0 });
    expect(s.gear['armor:1:2']).toMatchObject({ level: 1, copies: 0 });
    expect(s.gear['weapon:sword:2:1']).toMatchObject({ level: 2, copies: 0 }); // level repaired to 1, then pays its own copy
    expect(s.gear['armor:0:1']).toMatchObject({ level: GEAR.maxLevel, copies: 5 }); // huge level clamps to max, no spend
  });
});

describe('equipped ids are validated on load (GEAR-01 fix2)', () => {
  it('drops equips pointing at removed, missing or wrong-slot gear; keeps valid ones', () => {
    const bad = deserialize(
      JSON.stringify({ gear: { 'weapon:sword:0:0': 7, 'armor:0:0': null }, equipped: { weapon: 'weapon:sword:0:0', armor: 'armor:0:0' } }),
    );
    expect(bad.equipped).toEqual({ weapon: null, armor: null });
    expect(() => heroStats(bad)).not.toThrow();
    const ghost = deserialize('{"gear":{},"equipped":{"weapon":"weapon:9:9","armor":"weapon:sword:0:0"}}');
    expect(ghost.equipped).toEqual({ weapon: null, armor: null });
    expect(() => heroStats(ghost)).not.toThrow();
    const wrong = deserialize(
      '{"gear":{"weapon:sword:0:0":{"level":1,"copies":0},"armor:1:1":{"level":2,"copies":0}},"equipped":{"weapon":"armor:1:1","armor":"armor:1:1"}}',
    );
    expect(wrong.equipped).toEqual({ weapon: null, armor: 'armor:1:1' });
    const ok = deserialize('{"gear":{"weapon:sword:0:0":{"level":1,"copies":0}},"equipped":{"weapon":"weapon:sword:0:0"}}');
    expect(ok.equipped.weapon).toBe('weapon:sword:0:0');
  });
});

describe('gear names (GEAR-ART-02, WPN-02)', () => {
  it('names 3 weapon families × 5 rarities + 5 armors, × 4 tiers, all unique', () => {
    const seen = new Set<string>();
    for (const family of WEAPON_FAMILIES)
      for (let rarity = 0; rarity < 5; rarity++)
        for (let tier = 0; tier < GEAR.tiersPerRarity; tier++) {
          const n = gearName({ type: 'weapon', family, rarity, tier });
          expect(n).toBe(`${GEAR_BASE_NAMES.weapon[family][rarity]} ${tier + 1}`);
          seen.add(n);
        }
    for (let rarity = 0; rarity < 5; rarity++)
      for (let tier = 0; tier < GEAR.tiersPerRarity; tier++) seen.add(gearName({ type: 'armor', rarity, tier }));
    expect(seen.size).toBe(80);
    expect(gearName({ type: 'weapon', family: 'sword', rarity: 2, tier: 2 })).toBe('물결 카타나 3');
    expect(gearName({ type: 'weapon', family: 'staff', rarity: 4, tier: 0 })).toBe('금월 나기나타 1');
    expect(gearName({ type: 'weapon', family: 'claw', rarity: 0, tier: 3 })).toBe('삼베 철조 4');
    expect(gearName({ type: 'weapon', rarity: 4, tier: 1 })).toBe('월백 태도 2'); // no family → sword
    expect(gearName({ type: 'armor', rarity: 4, tier: 0 })).toBe('금월 대갑 1');
  });
  it('the 15 weapon base names are all distinct', () => {
    const all = WEAPON_FAMILIES.flatMap((f) => [...GEAR_BASE_NAMES.weapon[f]]);
    expect(all).toHaveLength(15);
    expect(new Set(all).size).toBe(15);
  });
});

describe('weapon families (WPN-02)', () => {
  const load = (gear: object, equipped: object = {}) => deserialize(JSON.stringify({ gear, equipped }));

  it('ids: weapons carry the family, armor ids are unchanged', () => {
    expect(gearId({ type: 'weapon', family: 'claw', rarity: 3, tier: 1 })).toBe('weapon:claw:3:1');
    expect(gearId({ type: 'armor', rarity: 2, tier: 0 })).toBe('armor:2:0');
    expect(parseGearId('weapon:staff:4:2')).toEqual({ type: 'weapon', family: 'staff', rarity: 4, tier: 2 });
    expect(tryParseGearId('weapon:bow:1:1')).toBeNull();
    expect(tryParseGearId('weapon:sword:5:0')).toBeNull();
    expect(tryParseGearId('weapon:sword:0:4')).toBeNull();
    expect(tryParseGearId('armor:1:1:1')).toBeNull();
  });

  it('migrates legacy weapon ids: r0-r3 → sword, r4 → staff, with level/copies/lock intact', () => {
    for (let r = 0; r < 5; r++) {
      const s = load({ [`weapon:${r}:2`]: { level: 7, copies: 3, locked: true } });
      const id = `weapon:${r === 4 ? 'staff' : 'sword'}:${r}:2`;
      expect(Object.keys(s.gear)).toEqual([id]);
      expect(s.gear[id]).toEqual({ level: 7, copies: 3, locked: true });
    }
  });

  it('legacy ids with leading zeros branch on the parsed rarity and are stored normalized', () => {
    const s = load({ 'weapon:04:1': { level: 3, copies: 1 }, 'weapon:03:0': { level: 2, copies: 0 } }, { weapon: 'weapon:04:1' });
    expect(Object.keys(s.gear).sort()).toEqual(['weapon:staff:4:1', 'weapon:sword:3:0']);
    expect(s.equipped.weapon).toBe('weapon:staff:4:1');
    expect(equippedWeaponRarity(s)).toBe(4);
    expect(equippedWeaponRarity(newGame(0))).toBe(0);
  });

  it('migrates equipped.weapon with the same mapping and keeps armor', () => {
    const s = load(
      { 'weapon:4:1': { level: 2, copies: 0 }, 'armor:1:1': { level: 1, copies: 0 } },
      { weapon: 'weapon:4:1', armor: 'armor:1:1' },
    );
    expect(s.equipped).toEqual({ weapon: 'weapon:staff:4:1', armor: 'armor:1:1' });
    expect(equippedWeaponFamily(s)).toBe('staff');
    const sw = load({ 'weapon:1:0': { level: 1, copies: 0 } }, { weapon: 'weapon:1:0' });
    expect(sw.equipped.weapon).toBe('weapon:sword:1:0');
  });

  it('is idempotent: loading the migrated save again changes nothing', () => {
    const once = load(
      { 'weapon:0:0': { level: 4, copies: 2 }, 'weapon:4:3': { level: 9, copies: 1, locked: true }, 'armor:2:2': { level: 3, copies: 0 }, 'weapon:claw:1:1': { level: 2, copies: 5 } },
      { weapon: 'weapon:4:3', armor: 'armor:2:2' },
    );
    const twice = deserialize(serialize(once));
    expect(twice.gear).toEqual(once.gear);
    expect(twice.equipped).toEqual(once.equipped);
    expect(Object.keys(once.gear).sort()).toEqual(['armor:2:2', 'weapon:claw:1:1', 'weapon:staff:4:3', 'weapon:sword:0:0']);
  });

  it('collisions: higher level wins, then more copies, copies are never summed, a lock is never lost', () => {
    const a = load({ 'weapon:1:1': { level: 3, copies: 9 }, 'weapon:sword:1:1': { level: 5, copies: 0 } });
    expect(a.gear['weapon:sword:1:1']).toEqual({ level: 5, copies: 0 });
    const b = load({ 'weapon:sword:1:1': { level: 5, copies: 0 }, 'weapon:1:1': { level: 3, copies: 9 } }); // order independent
    expect(b.gear['weapon:sword:1:1']).toEqual({ level: 5, copies: 0 });
    const c = load({ 'weapon:1:1': { level: 4, copies: 2, locked: true }, 'weapon:sword:1:1': { level: 4, copies: 6 } });
    expect(c.gear['weapon:sword:1:1']).toEqual({ level: 4, copies: 6, locked: true });
    expect(Object.keys(c.gear)).toHaveLength(1);
  });

  it('drops unknown families and out-of-range ids; a dropped equipped weapon becomes empty', () => {
    const s = load(
      { 'weapon:bow:1:1': { level: 1, copies: 0 }, 'weapon:sword:7:0': { level: 1, copies: 0 }, 'armor:9:9': { level: 1, copies: 0 }, 'weapon:sword:0:0': { level: 1, copies: 0 } },
      { weapon: 'weapon:bow:1:1' },
    );
    expect(Object.keys(s.gear)).toEqual(['weapon:sword:0:0']);
    expect(s.equipped.weapon).toBeNull();
    expect(equippedWeaponFamily(s)).toBe('sword');
  });

  it('equippedWeaponFamily follows the equipped weapon', () => {
    const s = newGame(0);
    expect(equippedWeaponFamily(s)).toBe('sword');
    s.gear['weapon:claw:2:1'] = { level: 1, copies: 0 };
    equipGear(s, 'weapon:claw:2:1');
    expect(equippedWeaponFamily(s)).toBe('claw');
  });

  it('draws spread weapons evenly over the families without changing rarity odds', () => {
    const rng = mulberry32(12345);
    const fam = { sword: 0, staff: 0, claw: 0 };
    const rar = [0, 0, 0, 0, 0];
    let weapons = 0;
    for (let i = 0; i < 30000; i++) {
      const k = rollGear(rng);
      if (k.type !== 'weapon') continue;
      weapons++;
      fam[k.family!]++;
      rar[k.rarity]++;
    }
    for (const f of WEAPON_FAMILIES) expect(Math.abs(fam[f] / weapons - 1 / 3)).toBeLessThan(0.02);
    const total = GEAR.rarityWeights.reduce((a, b) => a + b, 0);
    expect(Math.abs(rar[0] / weapons - GEAR.rarityWeights[0] / total)).toBeLessThan(0.02);
    // deterministic for a fixed seed
    const a = [rollGear(mulberry32(7)), rollGear(mulberry32(7))];
    expect(a[0]).toEqual(a[1]);
  });

  it('equipBest keeps the equipped family on equal effect and switches only for a strictly better piece', () => {
    const s = newGame(0);
    s.gear['weapon:claw:1:0'] = { level: 1, copies: 0 };
    s.gear['weapon:sword:1:0'] = { level: 1, copies: 0 }; // same rarity/tier/level → same effect
    s.gear['weapon:staff:1:0'] = { level: 1, copies: 0 };
    s.equipped.weapon = 'weapon:staff:1:0';
    equipBest(s);
    expect(s.equipped.weapon).toBe('weapon:staff:1:0');
    s.equipped.weapon = 'weapon:claw:1:0';
    equipBest(s);
    expect(equippedWeaponFamily(s)).toBe('claw');
    s.gear['weapon:sword:2:0'] = { level: 1, copies: 0 };
    equipBest(s);
    expect(s.equipped.weapon).toBe('weapon:sword:2:0');
  });
});

describe('statLevels sanitizing on load (ACT-A5a fix1)', () => {
  const load = (statLevels: unknown) => deserialize(JSON.stringify({ ...JSON.parse(serialize(newGame(0))), statLevels }));

  it('repairs strings, NaN, Infinity (1e309), negatives and fractions for every stat', () => {
    for (const st of STATS) {
      expect(load({ [st.id]: 'oops' }).statLevels[st.id]).toBe(0);
      expect(load({ [st.id]: '10' }).statLevels[st.id]).toBe(0);
      expect(JSON.parse('{"x":1e309}').x).toBe(Infinity);
      expect(deserialize('{"statLevels":{"' + st.id + '":1e309}}').statLevels[st.id]).toBe(0);
      expect(load({ [st.id]: null }).statLevels[st.id]).toBe(0);
      expect(load({ [st.id]: -5 }).statLevels[st.id]).toBe(0);
      expect(load({ [st.id]: 7.9 }).statLevels[st.id]).toBe(7);
      expect(load({ [st.id]: 1e9 }).statLevels[st.id]).toBe(Number.isFinite(st.maxLevel) ? st.maxLevel : 1e9);
    }
  });

  it('a broken dodge level is harmless: finite stats, power and a working purchase', () => {
    const s = load({ dodge: 'oops' });
    expect(heroStats(s).dodge).toBe(0);
    expect(Number.isFinite(combatPower(heroStats(s)).log10())).toBe(true);
    s.gold = Big.of(1e12);
    s.bestStage = 10;
    expect(() => upgradeStat(s, 'dodge', 1)).not.toThrow();
    expect(s.statLevels.dodge).toBe(1);
    expect(load({ dodge: '10' }).statLevels.dodge).toBe(0);
  });

  it('keeps valid saves unchanged, including unbounded stats, and round-trips', () => {
    const s = newGame(0);
    Object.assign(s.statLevels, { atk: 12345, hp: 999, regen: 40, aspd: 200, critRate: 500, critDmg: 77, multiShot: 300, dodge: 118 });
    const back = deserialize(serialize(s));
    expect(back.statLevels).toEqual(s.statLevels);
    expect(deserialize('{}').statLevels.dodge).toBe(0); // old save without the key
  });
});

describe('dodge (ACT-A5a)', () => {
  it('starts at 0 and grows 0.15%p per level', () => {
    const s = newGame(0);
    expect(heroStats(s).dodge).toBe(0);
    s.statLevels.dodge = 100;
    expect(heroStats(s).dodge).toBeCloseTo(0.15, 10);
  });

  it('never exceeds the 30% cap, even for absurd or broken levels', () => {
    const s = newGame(0);
    for (const lv of [200, 201, 5000, 1e9]) {
      s.statLevels.dodge = lv;
      expect(heroStats(s).dodge).toBe(HERO.dodgeCap);
    }
    s.statLevels.dodge = -50;
    expect(heroStats(s).dodge).toBe(0);
    for (const bad of [NaN, Infinity, -Infinity]) {
      s.statLevels.dodge = bad; // one rule: non-finite → 0 (display and roll agree)
      expect(heroStats(s).dodge).toBe(0);
    }
    expect(rollDodge({ ...heroStats(s), dodge: NaN }, () => 0)).toBe(false);
    expect(rollDodge({ ...heroStats(s), dodge: Infinity }, () => 0.99)).toBe(false);
    expect(rollDodge({ ...heroStats(s), dodge: 0.99 }, () => 0.31)).toBe(false); // clamped at roll time too
  });

  it('level 200 reaches exactly the cap and the stat stops there', () => {
    const d = statDef('dodge');
    expect(d.maxLevel * HERO.dodgePerLevel).toBeCloseTo(HERO.dodgeCap, 10);
    const s = newGame(0);
    s.bestStage = d.unlockStage;
    s.gold = Big.of(1e300);
    s.statLevels.dodge = 195;
    expect(upgradeStat(s, 'dodge', 50)).toBe(5); // stops at maxLevel
    expect(s.statLevels.dodge).toBe(d.maxLevel);
    expect(upgradeStat(s, 'dodge', 1)).toBe(0);
  });

  it('old saves without statLevels.dodge load as level 0', () => {
    const old = deserialize('{"statLevels":{"atk":5,"hp":3}}');
    expect(old.statLevels.dodge).toBe(0);
    expect(old.statLevels.atk).toBe(5);
    expect(heroStats(old).dodge).toBe(0);
    expect(deserialize(serialize(old)).statLevels.dodge).toBe(0);
  });

  it('rollDodge compares the roll with the chance (fixed rng)', () => {
    const h = { ...heroStats(newGame(0)), dodge: 0.2 };
    expect(rollDodge(h, () => 0.19)).toBe(true);
    expect(rollDodge(h, () => 0.2)).toBe(false);
    expect(rollDodge(h, () => 0.99)).toBe(false);
    expect(rollDodge({ ...h, dodge: 0 }, () => 0)).toBe(false); // 0% never dodges
    let hits = 0;
    const rng = mulberry32(99);
    for (let i = 0; i < 20000; i++) if (rollDodge(h, rng)) hits++;
    expect(Math.abs(hits / 20000 - 0.2)).toBeLessThan(0.01);
  });

  it('unlocks at stage 10 and the cost curve matches the geometric rule', () => {
    const d = statDef('dodge');
    expect(d.unlockStage).toBe(10);
    const s = newGame(0);
    s.gold = Big.of(1e9);
    s.bestStage = 9;
    expect(upgradeStat(s, 'dodge', 1)).toBe(0);
    s.bestStage = 10;
    expect(statCost('dodge', 0).toNumber()).toBeCloseTo(150, 6);
    expect(statCost('dodge', 1).toNumber()).toBeCloseTo(165, 6);
    let sum = Big.ZERO;
    for (let l = 5; l < 20; l++) sum = sum.add(statCost('dodge', l));
    expect(statCostN('dodge', 5, 15).ratio(sum)).toBeCloseTo(1, 6);
    expect(upgradeStat(s, 'dodge', 1)).toBe(1);
    expect(STATS.some((x) => x.id === 'dodge')).toBe(true);
  });

  it('combat power rises with dodge as effective HP, and is unchanged at 0%', () => {
    const s = newGame(0);
    const h0 = heroStatsOf(s);
    const base = combatPower(h0);
    expect(combatPower({ ...h0, dodge: 0 }).ratio(base)).toBeCloseTo(1, 10);
    // independent pre-dodge formula as the baseline, so a regression in combatPower is caught
    const legacy = (h: typeof h0) =>
      h.atk.mul(h.aspd * (1 + h.critRate * (h.critDmg - 1)) * (1 + h.multiShot)).mul(Big.fromLog10(h.maxHp.log10() / 2));
    for (const lv of [0, 7, 120]) {
      const g = newGame(0);
      g.statLevels.atk = lv * 3; g.statLevels.hp = lv * 2; g.statLevels.critRate = lv; g.statLevels.aspd = lv;
      const h = heroStatsOf(g);
      expect(combatPower({ ...h, dodge: 0 }).ratio(legacy(h))).toBeCloseTo(1, 10);
    }
    const capped = combatPower({ ...h0, dodge: HERO.dodgeCap });
    // sqrt(1 / 0.7) ≈ 1.195
    expect(capped.ratio(base)).toBeCloseTo(Math.sqrt(1 / (1 - HERO.dodgeCap)), 6);
  });
});

describe('enemy kinds and boss patterns (ACT-A34c)', () => {
  const kindsOf = (stage: number, seed: number, waves = 300) => {
    const rng = mulberry32(seed);
    return Array.from({ length: waves }, () => waveKinds(stage, STAGE.waveSize, rng));
  };

  it('is deterministic for the same rng and always returns n kinds', () => {
    expect(waveKinds(30, 5, mulberry32(1))).toEqual(waveKinds(30, 5, mulberry32(1)));
    expect(kindsOf(30, 2)).toEqual(kindsOf(30, 2));
    for (const n of [0, 1, 2, 5, 9]) expect(waveKinds(50, n, mulberry32(3))).toHaveLength(n);
  });

  it('is all melee before the unlock stages and each kind appears from its stage', () => {
    for (const w of kindsOf(5, 4)) expect(w.every((k) => k === 'melee')).toBe(true);
    expect(kindsOf(ENEMY_KINDS.ranged.unlockStage - 1, 5).flat().includes('ranged')).toBe(false);
    expect(kindsOf(ENEMY_KINDS.ranged.unlockStage, 5).flat().includes('ranged')).toBe(true);
    expect(kindsOf(ENEMY_KINDS.charger.unlockStage - 1, 6).flat().includes('charger')).toBe(false);
    expect(kindsOf(ENEMY_KINDS.charger.unlockStage, 6, 600).flat().includes('charger')).toBe(true);
  });

  it('keeps melee the majority and respects per-wave caps, with shares that grow slowly', () => {
    for (const st of [6, 12, 30, 100, 1000]) {
      const waves = kindsOf(st, st);
      for (const w of waves) {
        expect(w.filter((k) => k === 'melee').length).toBeGreaterThan(w.length / 2);
        expect(w.filter((k) => k === 'ranged').length).toBeLessThanOrEqual(ENEMY_KINDS.ranged.maxPerWave);
        expect(w.filter((k) => k === 'charger').length).toBeLessThanOrEqual(ENEMY_KINDS.charger.maxPerWave);
      }
    }
    const share = (st: number) => kindsOf(st, 9, 800).flat().filter((k) => k !== 'melee').length / (800 * STAGE.waveSize);
    expect(share(12)).toBeLessThan(share(60));
    expect(share(1000)).toBeLessThan(0.5);
  });

  it('keeps gold per kill equal across kinds', () => {
    for (const k of Object.values(ENEMY_KINDS)) expect(k.goldMul).toBe(1);
    expect(BOSS_PATTERNS.summon.goldMul).toBe(0);
    expect(BOSS_PATTERNS.summon.countsAsKill).toBe(false);
  });

  it('unlocks boss patterns step by step', () => {
    expect(bossPatternsAt(9)).toEqual({ slam: false, summon: false, enrage: false });
    expect(bossPatternsAt(10)).toEqual({ slam: true, summon: false, enrage: false });
    expect(bossPatternsAt(20)).toEqual({ slam: true, summon: true, enrage: false });
    expect(bossPatternsAt(30)).toEqual({ slam: true, summon: true, enrage: true });
  });

  it('enrages once, only below the HP ratio and only once unlocked', () => {
    const r = BOSS_PATTERNS.enrage.hpRatio;
    expect(shouldEnrage(29, 0.1, false)).toBe(false); // not unlocked
    expect(shouldEnrage(30, r + 0.01, false)).toBe(false);
    expect(shouldEnrage(30, r, false)).toBe(true);
    expect(shouldEnrage(30, 0.01, false)).toBe(true);
    expect(shouldEnrage(30, 0.01, true)).toBe(false); // already raged
  });

  it('summons never exceed the concurrent cap', () => {
    const S = BOSS_PATTERNS.summon;
    expect(summonCount(19, 0)).toBe(0);
    expect(summonCount(20, 0)).toBe(S.count);
    expect(summonCount(20, S.maxConcurrent - 1)).toBe(1);
    expect(summonCount(20, S.maxConcurrent)).toBe(0);
    expect(summonCount(20, S.maxConcurrent + 5)).toBe(0);
  });

  it('does not touch saves: nothing about kinds or patterns is stored', () => {
    const s = newGame(0);
    const json = serialize(s);
    expect(json).not.toMatch(/ranged|charger|enrage|slam/);
    expect(deserialize(json).statLevels).toEqual(s.statLevels);
  });
});

describe('stages', () => {
  it('scales enemies up and labels chapters', () => {
    expect(stageInfo(1).label).toBe('1-1');
    expect(stageInfo(10).label).toBe('1-10');
    expect(stageInfo(11).label).toBe('2-1');
    expect(stageInfo(20).mobHp.gte(stageInfo(19).mobHp)).toBe(true);
    expect(stageInfo(5).bossHp.ratio(stageInfo(5).mobHp)).toBeCloseTo(STAGE.bossHpMul);
  });

  it('BAL-02: 24 mobs per stage; boss HP/gold, offline gold/min and passive gold/s match the 16-mob tuning', () => {
    expect(STAGE.mobsPerStage).toBe(24);
    for (const stage of [1, 10, 50, 150]) {
      const i = stage - 1;
      const info = stageInfo(stage);
      expect(info.bossHp.ratio(Big.grow(9, 1.17, i).mul(20))).toBeCloseTo(1, 9);
      expect(info.goldPerBoss.ratio(Big.grow(1.5, 1.18, i).mul(16))).toBeCloseTo(1, 9);
      // mob HP is unchanged, so a 24-mob stage has 1.5× the total HP; gold per mob is ×4/3
      expect(info.mobHp.ratio(Big.grow(9, 1.17, i))).toBeCloseTo(1, 9);
      expect(info.mobHp.mul(STAGE.mobsPerStage).ratio(Big.grow(9, 1.17, i).mul(16))).toBeCloseTo(1.5, 9);
      expect(info.goldPerMob.ratio(Big.grow(1.5, 1.18, i))).toBeCloseTo(4 / 3, 9);
      // per-minute mob gold (offline) and passive gold/s
      expect(info.goldPerMob.mul(IDLE.killsPerMin).ratio(Big.grow(1.5, 1.18, i).mul(20))).toBeCloseTo(1, 9);
      expect(info.goldPerMob.mul(IDLE.passiveMobGoldPerSec).ratio(Big.grow(1.5, 1.18, i).mul(0.4))).toBeCloseTo(1, 9);
    }
  });

  it('a 16/16 save keeps working under the 24-mob quota', () => {
    const s = newGame(0);
    s.stageKills = 16;
    expect(bossReady(s)).toBe(false);
    for (let i = 0; i < 8; i++) mobKilled(s);
    expect(s.stageKills).toBe(24);
    expect(bossReady(s)).toBe(true);
  });

  it('kill quota → boss → next stage, failure handling', () => {
    const s = newGame(0);
    for (let i = 0; i < STAGE.mobsPerStage; i++) mobKilled(s);
    expect(bossReady(s)).toBe(true);
    bossKilled(s);
    expect(s.stage).toBe(2);
    expect(s.bestStage).toBe(2);
    expect(s.gems).toBe(90 + STAGE.bossGemReward);
    bossFailed(s);
    expect(s.autoBoss).toBe(false);
    heroDied(s);
    expect(s.stage).toBe(1);
    expect(s.bestStage).toBe(2);
  });
});

describe('skills', () => {
  it('requires unlock stage and gold', () => {
    const s = newGame(0);
    s.gold = Big.of(1e6);
    expect(learnSkill(s, 'slash')).toBe(false); // unlocks at stage 2
    s.bestStage = 2;
    expect(learnSkill(s, 'slash')).toBe(true);
    expect(s.skillLevels.slash).toBe(1);
  });
});

describe('idle reward', () => {
  it('ignores short absences and caps long ones', () => {
    const s = newGame(0);
    s.bestStage = 10;
    expect(idleReward(s, 30_000)).toBeNull();
    const day = idleReward(s, 24 * 3600 * 1000)!;
    expect(day.seconds).toBe(IDLE.maxSec);
    const claimed = claimIdle(s, 24 * 3600 * 1000)!;
    expect(claimed.gold.cmp(day.gold)).toBe(0);
    expect(s.gold.cmp(day.gold)).toBe(0);
    expect(s.lastSeen).toBe(24 * 3600 * 1000);
  });

  it('grants a reward computed earlier even after lastSeen was refreshed', () => {
    const s = newGame(0);
    s.bestStage = 10;
    const r = idleReward(s, 3 * 3600 * 1000)!;
    s.lastSeen = 3 * 3600 * 1000 + 5000; // autosave while popup open
    expect(idleReward(s, s.lastSeen + 1000)).toBeNull();
    grantIdle(s, r, s.lastSeen + 1000);
    expect(s.gold.cmp(r.gold)).toBe(0);
    expect(s.gems).toBe(90 + r.gems);
  });
});

describe('passive income', () => {
  it('pays a fraction of best-stage mob gold every second', () => {
    const s = newGame(0);
    s.bestStage = 21;
    const perSec = passiveGoldPerSec(s);
    expect(perSec.ratio(stageInfo(20).goldPerMob)).toBeCloseTo(IDLE.passiveMobGoldPerSec);
    const added = tickPassive(s, 10);
    expect(added.ratio(perSec)).toBeCloseTo(10);
    expect(s.gold.cmp(added)).toBe(0);
  });

  it('is non-zero from the very first stage', () => {
    expect(passiveGoldPerSec(newGame(0)).isZero()).toBe(false);
  });
});

describe('save', () => {
  it('round-trips state and fills new fields', () => {
    const s = newGame(0);
    s.gold = Big.grow(3, 1.5, 300);
    s.statLevels.atk = 42;
    s.gear['armor:2:1'] = { level: 3, copies: 1 };
    const back = deserialize(serialize(s));
    expect(back.gold.cmp(s.gold)).toBe(0);
    expect(back.statLevels.atk).toBe(42);
    expect(back.gear['armor:2:1']).toEqual({ level: 3, copies: 1 });
    const partial = deserialize('{"stage":7}');
    expect(partial.stage).toBe(7);
    expect(partial.statLevels.hp).toBe(0);
  });
});
