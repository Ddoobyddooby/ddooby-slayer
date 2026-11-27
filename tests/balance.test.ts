import { describe, expect, it } from 'vitest';
import { Big } from '../src/core/bignum';
import { STAGE, STATS, type StatId } from '../src/core/balance';
import { bossKilled, learnSkill, mobKilled, tickPassive, upgradeStat } from '../src/core/actions';
import { heroStats, skillDamage, stageInfo, statCost, skillDef } from '../src/core/formulas';
import { newGame, type GameState } from '../src/core/state';

/**
 * Coarse progression model (no gacha luck): greedy player spends gold on the
 * cheapest unlocked stat, learns skills when affordable, and challenges the boss
 * when expected boss kill time < timer and survivable. Returns minutes to reach stages.
 */
function simulate(maxMinutes: number): Map<number, number> {
  const s: GameState = newGame(0);
  const reached = new Map<number, number>([[1, 0]]);
  const walkSec = 2.4 / STAGE.waveSize; // one walk-in per wave, shared by its mobs
  let t = 0;
  const dpsOf = () => {
    const h = heroStats(s);
    const crit = 1 + h.critRate * (h.critDmg - 1);
    let dps = h.atk.mul(h.aspd * crit * (1 + h.multiShot));
    for (const id of ['slash', 'whirl', 'thunder'] as const) {
      if (s.skillLevels[id] > 0) dps = dps.add(skillDamage(s, h, id).mul(skillDef(id).hits / skillDef(id).cooldown));
    }
    return { h, dps };
  };
  const spend = () => {
    for (let guard = 0; guard < 500; guard++) {
      const options: StatId[] = STATS.filter((d) => s.bestStage >= d.unlockStage).map((d) => d.id);
      options.sort((a, b) => statCost(a, s.statLevels[a]).cmp(statCost(b, s.statLevels[b])));
      if (!options.some((id) => upgradeStat(s, id, 1) > 0)) break;
    }
    for (const id of ['slash', 'whirl', 'thunder', 'rage'] as const) learnSkill(s, id);
  };
  while (t < maxMinutes * 60 && s.stage < 400) {
    const info = stageInfo(s.stage);
    const { h, dps } = dpsOf();
    const bossKillSec = info.bossHp.ratio(dps);
    const bossDmgTaken = info.bossAtk.mul(Math.min(bossKillSec, STAGE.bossTimeSec));
    const canBoss = bossKillSec < STAGE.bossTimeSec * 0.9 && bossDmgTaken.lte(h.maxHp.add(h.regen.mul(bossKillSec)));
    // farm one stage worth of mobs
    const mobSec = Math.max(info.mobHp.ratio(dps), 1 / h.aspd) + walkSec;
    for (let i = 0; i < STAGE.mobsPerStage; i++) mobKilled(s);
    t += mobSec * STAGE.mobsPerStage;
    tickPassive(s, mobSec * STAGE.mobsPerStage);
    if (canBoss) {
      t += bossKillSec + walkSec;
      tickPassive(s, bossKillSec + walkSec);
      bossKilled(s);
      if (!reached.has(s.stage)) reached.set(s.stage, t / 60);
    }
    spend();
  }
  return reached;
}

describe('balance', () => {
  it('progression pace is in a sane range', () => {
    const r = simulate(12 * 60);
    const at = (st: number) => r.get(st) ?? Infinity;
    const report = [10, 20, 30, 50, 80, 100, 150].map((st) => `${st}:${at(st).toFixed(1)}m`).join(' ');
    console.log('[balance] minutes to reach stage →', report);
    expect(at(10)).toBeLessThan(10); // early game is quick
    expect(at(30)).toBeGreaterThan(5);
    expect(at(30)).toBeLessThan(120);
    expect(at(50)).toBeGreaterThan(at(30)); // keeps slowing down
  });

  it('gold growth outpaces cost so long sessions keep progressing', () => {
    const g = Big.grow(1, STAGE.goldGrowth, 1).toNumber();
    expect(g).toBeGreaterThan(STATS.find((d) => d.id === 'atk')!.costGrowth);
  });
});
