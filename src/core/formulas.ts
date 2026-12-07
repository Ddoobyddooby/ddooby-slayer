import { Big } from './bignum';
import {
  GEAR,
  HERO,
  IDLE,
  RAGE_BUFF_PER_LEVEL,
  SKILLS,
  STAGE,
  STATS,
  type SkillDef,
  type SkillId,
  type StatDef,
  type StatId,
} from './balance';
import { parseGearId, type GameState, type GearKey, type GearType } from './state';

export type Rng = () => number;

// ---------- stats ----------

export function statDef(id: StatId): StatDef {
  const d = STATS.find((s) => s.id === id);
  if (!d) throw new Error(`unknown stat ${id}`);
  return d;
}

export function statCost(id: StatId, level: number): Big {
  const d = statDef(id);
  return Big.grow(d.costBase, d.costGrowth, level);
}

/** Total cost of buying `count` levels starting from `level` (geometric series). */
export function statCostN(id: StatId, level: number, count: number): Big {
  const d = statDef(id);
  const first = Big.grow(d.costBase, d.costGrowth, level);
  const r = d.costGrowth;
  // first × (r^n − 1) / (r − 1)
  const factor = Big.grow(1, r, count).sub(Big.ONE).div(r - 1);
  return first.mul(factor);
}

/** How many levels can be bought with `gold` (bounded by maxLevel and `cap`). */
export function affordableLevels(id: StatId, level: number, gold: Big, cap = Infinity): number {
  const d = statDef(id);
  const limit = Math.min(cap, d.maxLevel - level);
  if (limit <= 0) return 0;
  const first = statCost(id, level);
  if (gold.cmp(first) < 0) return 0;
  // solve first × (r^n − 1)/(r − 1) <= gold  →  n = log_r(gold(r−1)/first + 1)
  const ratio = gold.mul(d.costGrowth - 1).div(first).add(Big.ONE);
  const n = Math.floor(ratio.log10() / Math.log10(d.costGrowth) + 1e-9);
  return Math.max(0, Math.min(limit, n));
}

export interface HeroStats {
  atk: Big;
  maxHp: Big;
  regen: Big; // HP per second
  aspd: number; // attacks per second
  critRate: number; // 0..1
  critDmg: number; // multiplier
  multiShot: number; // chance 0..1 of a bonus hit
  dodge: number; // chance 0..HERO.dodgeCap to avoid an enemy attack
}

export function gearEffect(key: GearKey, level: number, equipped: boolean): number {
  const idx = key.rarity * GEAR.tiersPerRarity + key.tier;
  const base = GEAR.ownedBase * GEAR.ownedTierGrowth ** idx;
  const lv = 1 + (level - 1) * GEAR.levelBonus;
  return base * lv * (equipped ? GEAR.equipMulOfOwned : 1);
}

/** Sum of % bonuses from gear of one type: owned (all) + equipped (one). */
export function gearBonus(s: GameState, type: GearType): number {
  let total = 0;
  for (const [id, owned] of Object.entries(s.gear)) {
    const k = parseGearId(id);
    if (k.type !== type) continue;
    total += gearEffect(k, owned.level, false);
  }
  const eq = s.equipped[type];
  if (eq && s.gear[eq]) total += gearEffect(parseGearId(eq), s.gear[eq].level, true);
  return total;
}

export function heroStats(s: GameState, rageActive = false): HeroStats {
  const L = s.statLevels;
  const atkMul = (1 + gearBonus(s, 'weapon')) * (rageActive ? rageMultiplier(s) : 1);
  const hpMul = 1 + gearBonus(s, 'armor');
  return {
    atk: Big.grow(HERO.atkBase, HERO.atkGrowth, L.atk).mul(atkMul),
    maxHp: Big.grow(HERO.hpBase, HERO.hpGrowth, L.hp).mul(hpMul),
    regen: Big.grow(HERO.regenBase, HERO.regenGrowth, L.regen).mul(hpMul),
    aspd: HERO.aspdBase + HERO.aspdPerLevel * L.aspd,
    critRate: Math.min(1, HERO.critRateBase + HERO.critRatePerLevel * L.critRate),
    critDmg: HERO.critDmgBase + HERO.critDmgPerLevel * L.critDmg,
    multiShot: Math.min(1, HERO.multiShotPerLevel * L.multiShot),
    dodge: dodgeChance(HERO.dodgePerLevel * L.dodge),
  };
}

/** One rule for every dodge path: non-finite → 0, otherwise clamped to 0..HERO.dodgeCap. */
export function dodgeChance(x: number): number {
  return Number.isFinite(x) ? Math.min(HERO.dodgeCap, Math.max(0, x)) : 0;
}

/** Battle power shown in the UI: expected DPS-ish × sqrt(HP) on a log scale. */
export function combatPower(h: HeroStats): Big {
  const critFactor = 1 + h.critRate * (h.critDmg - 1);
  const dps = h.atk.mul(h.aspd * critFactor * (1 + h.multiShot));
  // dodging avoids a share of hits, so effective HP is maxHp / (1 − dodge); the cap keeps the divisor ≥ 0.7
  const effHpLog = h.maxHp.log10() - Math.log10(1 - dodgeChance(h.dodge));
  return dps.mul(Big.fromLog10(effHpLog / 2));
}

// ---------- combat ----------

export interface AttackRoll {
  damage: Big;
  crit: boolean;
  hits: number;
}

/** Normal attack: crit roll, then multi-shot roll for an extra hit. */
export function rollAttack(h: HeroStats, rng: Rng): AttackRoll {
  const crit = rng() < h.critRate;
  const damage = crit ? h.atk.mul(h.critDmg) : h.atk;
  const hits = rng() < h.multiShot ? 2 : 1;
  return { damage, crit, hits };
}

/** Does the hero avoid one incoming enemy attack? The caller applies it per hit (no damage, shows "회피"). */
export function rollDodge(h: HeroStats, rng: Rng): boolean {
  return rng() < dodgeChance(h.dodge);
}

// ---------- skills ----------

export function skillDef(id: SkillId): SkillDef {
  const d = SKILLS.find((s) => s.id === id);
  if (!d) throw new Error(`unknown skill ${id}`);
  return d;
}

export function skillUnlocked(s: GameState, id: SkillId): boolean {
  return s.bestStage >= skillDef(id).unlockStage;
}

/** Skill level 0 means "not learned"; learning costs the level-0 price. */
export function skillCost(id: SkillId, level: number): Big {
  const d = skillDef(id);
  return Big.grow(d.costBase, d.costGrowth, level);
}

export function skillDamage(s: GameState, h: HeroStats, id: SkillId): Big {
  const d = skillDef(id);
  const lv = s.skillLevels[id];
  return h.atk.mul(d.dmgMul + d.dmgMulPerLevel * Math.max(0, lv - 1));
}

export function rageMultiplier(s: GameState): number {
  const d = skillDef('rage');
  return (d.buffAtkMul ?? 1) + RAGE_BUFF_PER_LEVEL * Math.max(0, s.skillLevels.rage - 1);
}

// ---------- stages ----------

export interface StageInfo {
  stage: number;
  chapter: number;
  sub: number; // 1..perChapter
  label: string;
  mobHp: Big;
  mobAtk: Big;
  bossHp: Big;
  bossAtk: Big;
  goldPerMob: Big;
  goldPerBoss: Big;
}

export function stageInfo(stage: number): StageInfo {
  const i = stage - 1;
  const chapter = Math.floor(i / STAGE.perChapter) + 1;
  const sub = (i % STAGE.perChapter) + 1;
  const mobHp = Big.grow(STAGE.mobHpBase, STAGE.mobHpGrowth, i);
  const mobAtk = Big.grow(STAGE.mobAtkBase, STAGE.mobAtkGrowth, i);
  const goldPerMob = Big.grow(STAGE.goldBase, STAGE.goldGrowth, i);
  return {
    stage,
    chapter,
    sub,
    label: `${chapter}-${sub}`,
    mobHp,
    mobAtk,
    bossHp: mobHp.mul(STAGE.bossHpMul),
    bossAtk: mobAtk.mul(STAGE.bossAtkMul),
    goldPerMob,
    goldPerBoss: goldPerMob.mul(STAGE.bossGoldMul),
  };
}

// ---------- idle ----------

/** Gold earned per second just for being in the game (independent of kills). */
export function passiveGoldPerSec(s: GameState): Big {
  return stageInfo(Math.max(1, s.bestStage - 1)).goldPerMob.mul(IDLE.passiveMobGoldPerSec);
}

export interface IdleReward {
  seconds: number;
  gold: Big;
  gems: number;
}

export function idleReward(s: GameState, now: number): IdleReward | null {
  const elapsed = Math.floor((now - s.lastSeen) / 1000);
  if (elapsed < IDLE.minSecToShow) return null;
  const seconds = Math.min(elapsed, IDLE.maxSec);
  const info = stageInfo(Math.max(1, s.bestStage - 1));
  const gold = info.goldPerMob.mul((IDLE.killsPerMin * seconds) / 60);
  const gems = Math.floor((IDLE.gemsPerHour * seconds) / 3600);
  return { seconds, gold, gems };
}
