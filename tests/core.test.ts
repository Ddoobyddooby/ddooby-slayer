import { describe, expect, it } from 'vitest';
import { Big } from '../src/core/bignum';
import { GEAR, IDLE, STAGE } from '../src/core/balance';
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
  tickPassive,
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
