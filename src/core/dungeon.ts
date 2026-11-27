import { Big } from './bignum';
import { stageInfo } from './formulas';
import type { CounterId, GameState } from './state';

export type DungeonKind = 'gold' | 'gem';

export const DUNGEON = {
  keysPerDay: 2,
  durationSec: 30,
  /** Gold cave: mobs of (bestStage-1), each worth this many normal mob-golds. */
  goldKillMul: 5,
  goldMobAtkMul: 0.5,
  /** Gem mine level L fights the boss of stage L × stageStep, with extra HP. */
  gemStageStep: 3,
  gemBossHpMul: 1.5,
  gemBossAtkMul: 0.7,
  gemBase: 25,
  gemPerLevel: 5,
} as const;

/** Stage whose numbers the gold cave borrows. */
function goldStage(s: GameState): number {
  return Math.max(1, s.bestStage - 1);
}

export function goldDungeonInfo(s: GameState): { mobHp: Big; mobAtk: Big; goldPerKill: Big } {
  const info = stageInfo(goldStage(s));
  return {
    mobHp: info.mobHp,
    mobAtk: info.mobAtk.mul(DUNGEON.goldMobAtkMul),
    goldPerKill: info.goldPerMob.mul(DUNGEON.goldKillMul),
  };
}

export function gemDungeonInfo(level: number): { bossHp: Big; bossAtk: Big; gems: number } {
  const info = stageInfo(level * DUNGEON.gemStageStep);
  return {
    bossHp: info.bossHp.mul(DUNGEON.gemBossHpMul),
    bossAtk: info.bossAtk.mul(DUNGEON.gemBossAtkMul),
    gems: DUNGEON.gemBase + DUNGEON.gemPerLevel * (level - 1),
  };
}

export function canEnter(s: GameState, kind: DungeonKind): boolean {
  return s.daily.keys[kind] > 0;
}

function countRun(s: GameState): void {
  const id: CounterId = 'dungeons';
  s.counters[id] += 1;
}

/** Gold cave always costs a key on entry. */
export function enterGold(s: GameState): boolean {
  if (!canEnter(s, 'gold')) return false;
  s.daily.keys.gold -= 1;
  return true;
}

export function finishGold(s: GameState, kills: number): Big {
  const gold = goldDungeonInfo(s).goldPerKill.mul(kills);
  s.gold = s.gold.add(gold);
  countRun(s);
  return gold;
}

/** Gem mine only costs a key when cleared, so a failed attempt can be retried. */
export function finishGem(s: GameState, cleared: boolean): number {
  countRun(s);
  if (!cleared || !canEnter(s, 'gem')) return 0;
  const gems = gemDungeonInfo(s.gemDungeonLevel).gems;
  s.daily.keys.gem -= 1;
  s.gems += gems;
  s.gemDungeonLevel += 1;
  return gems;
}
