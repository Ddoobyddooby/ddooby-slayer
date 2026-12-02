import { describe, expect, it } from 'vitest';
import { Big } from '../src/core/bignum';
import { GEAR, GEAR_BASE_NAMES, IDLE, STAGE, gearName } from '../src/core/balance';
import {
  bossFailed,
  bossKilled,
  bossReady,
  claimIdle,
  drawGear,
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
  affordableLevels,
  heroStats,
  idleReward,
  passiveGoldPerSec,
  rollAttack,
  stageInfo,
  statCost,
  statCostN,
} from '../src/core/formulas';
import { deserialize, newGame, serialize } from '../src/core/state';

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
    const id = 'weapon:0:0';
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
    s.gear['weapon:0:0'] = { level: 1, copies: 7 };
    expect(canUpgradeAnyGear(s)).toBe(true);
    expect(upgradeAllGear(s)).toEqual({ items: 1, levels: 3 });
    expect(s.gear['weapon:0:0']).toEqual({ level: 4, copies: 1 });
    expect(canUpgradeAnyGear(s)).toBe(false);
  });

  it('skips locked gear and reports 0 when nothing can be upgraded', () => {
    const s = newGame(0);
    s.gear['weapon:0:0'] = { level: 1, copies: 5 };
    s.gear['armor:1:2'] = { level: 1, copies: 1 };
    expect(toggleGearLock(s, 'weapon:0:0')).toBe(true);
    expect(upgradeAllGear(s)).toEqual({ items: 1, levels: 1 });
    expect(s.gear['weapon:0:0']).toMatchObject({ level: 1, copies: 5, locked: true });
    expect(s.gear['armor:1:2']).toMatchObject({ level: 2, copies: 0 });
    expect(upgradeAllGear(s)).toEqual({ items: 0, levels: 0 });
    expect(canUpgradeAnyGear(s)).toBe(false);
    expect(levelUpGear(s, 'weapon:0:0')).toBe(true); // single upgrade ignores the lock
  });

  it('stops at the max level and never touches equipment', () => {
    const s = newGame(0);
    s.gear['weapon:3:0'] = { level: GEAR.maxLevel - 1, copies: 1000 };
    s.equipped.weapon = null;
    const before = 1000 - (GEAR.maxLevel - 1);
    expect(upgradeAllGear(s)).toEqual({ items: 1, levels: 1 });
    expect(s.gear['weapon:3:0']).toEqual({ level: GEAR.maxLevel, copies: before });
    expect(canUpgradeAnyGear(s)).toBe(false);
    expect(s.equipped.weapon).toBeNull();
  });

  it('lock toggles back and forth, only for owned gear', () => {
    const s = newGame(0);
    s.gear['weapon:0:0'] = { level: 1, copies: 0 };
    expect(toggleGearLock(s, 'weapon:0:0')).toBe(true);
    expect(toggleGearLock(s, 'weapon:0:0')).toBe(false);
    expect(toggleGearLock(s, 'armor:4:3')).toBe(false); // not owned
    expect(s.gear['armor:4:3']).toBeUndefined();
  });

  it('old saves without the lock flag load as unlocked; the flag survives a round trip', () => {
    const old = deserialize('{"gear":{"weapon:0:0":{"level":2,"copies":3}}}');
    expect(old.gear['weapon:0:0'].locked).toBeUndefined();
    expect(upgradeAllGear(old)).toEqual({ items: 1, levels: 1 });
    toggleGearLock(old, 'weapon:0:0');
    expect(deserialize(serialize(old)).gear['weapon:0:0'].locked).toBe(true);
  });

  it('corrupt gear entries load repaired and never upgrade for free or hang (GEAR-01 fix1)', () => {
    const s = deserialize(
      JSON.stringify({
        gear: {
          'weapon:0:0': { level: 1, copies: 1 },
          'armor:1:2': { level: 1 }, // copies missing
          'weapon:2:1': { level: -1e20, copies: 1 },
          'armor:0:1': { level: 1e30, copies: 5 },
          'weapon:3:0': { level: 2, copies: -4, locked: 'yes' },
          'armor:3:1': { level: 1, copies: null },
          'weapon:1:1': 7,
        },
      }),
    );
    for (const g of Object.values(s.gear)) {
      expect(Number.isInteger(g.level) && g.level >= 1 && g.level <= GEAR.maxLevel).toBe(true);
      expect(Number.isInteger(g.copies) && g.copies >= 0).toBe(true);
    }
    expect(s.gear['weapon:1:1']).toBeUndefined();
    expect(s.gear['weapon:3:0'].locked).toBeUndefined();
    const r = upgradeAllGear(s);
    expect(r).toEqual({ items: 2, levels: 2 }); // weapon:0:0 and the repaired weapon:2:1 (each pays its own 1 copy)
    expect(s.gear['weapon:0:0']).toMatchObject({ level: 2, copies: 0 });
    expect(s.gear['armor:1:2']).toMatchObject({ level: 1, copies: 0 });
    expect(s.gear['weapon:2:1']).toMatchObject({ level: 2, copies: 0 }); // level repaired to 1, then pays its own copy
    expect(s.gear['armor:0:1']).toMatchObject({ level: GEAR.maxLevel, copies: 5 }); // huge level clamps to max, no spend
  });
});

describe('equipped ids are validated on load (GEAR-01 fix2)', () => {
  it('drops equips pointing at removed, missing or wrong-slot gear; keeps valid ones', () => {
    const bad = deserialize(
      JSON.stringify({ gear: { 'weapon:0:0': 7, 'armor:0:0': null }, equipped: { weapon: 'weapon:0:0', armor: 'armor:0:0' } }),
    );
    expect(bad.equipped).toEqual({ weapon: null, armor: null });
    expect(() => heroStats(bad)).not.toThrow();
    const ghost = deserialize('{"gear":{},"equipped":{"weapon":"weapon:9:9","armor":"weapon:0:0"}}');
    expect(ghost.equipped).toEqual({ weapon: null, armor: null });
    expect(() => heroStats(ghost)).not.toThrow();
    const wrong = deserialize(
      '{"gear":{"weapon:0:0":{"level":1,"copies":0},"armor:1:1":{"level":2,"copies":0}},"equipped":{"weapon":"armor:1:1","armor":"armor:1:1"}}',
    );
    expect(wrong.equipped).toEqual({ weapon: null, armor: 'armor:1:1' });
    const ok = deserialize('{"gear":{"weapon:0:0":{"level":1,"copies":0}},"equipped":{"weapon":"weapon:0:0"}}');
    expect(ok.equipped.weapon).toBe('weapon:0:0');
  });
});

describe('gear names (GEAR-ART-02)', () => {
  it('names all 10 shapes × 4 tiers as "<base> <tier>"', () => {
    const seen = new Set<string>();
    for (const type of ['weapon', 'armor'] as const)
      for (let rarity = 0; rarity < 5; rarity++)
        for (let tier = 0; tier < GEAR.tiersPerRarity; tier++) {
          const n = gearName({ type, rarity, tier });
          expect(n).toBe(`${GEAR_BASE_NAMES[type][rarity]} ${tier + 1}`);
          seen.add(n);
        }
    expect(seen.size).toBe(40);
    expect(gearName({ type: 'weapon', rarity: 2, tier: 2 })).toBe('물결 카타나 3');
    expect(gearName({ type: 'armor', rarity: 4, tier: 0 })).toBe('금월 대갑 1');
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
