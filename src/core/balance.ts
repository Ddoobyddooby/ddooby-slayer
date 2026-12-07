/**
 * All tunable numbers live here. Values are ddooby-slayer's own — tuned with
 * tests/balance.test.ts, not copied from reference games.
 */

export type StatId = 'atk' | 'hp' | 'regen' | 'aspd' | 'critRate' | 'critDmg' | 'multiShot' | 'dodge';

export interface StatDef {
  id: StatId;
  name: string;
  /** Max upgrade level (Infinity for exponential stats). */
  maxLevel: number;
  /** Stage (1-based) at which the stat becomes upgradable. */
  unlockStage: number;
  costBase: number;
  costGrowth: number;
}

export const STATS: readonly StatDef[] = [
  { id: 'atk', name: '공격력', maxLevel: Infinity, unlockStage: 1, costBase: 6, costGrowth: 1.07 },
  { id: 'hp', name: '체력', maxLevel: Infinity, unlockStage: 1, costBase: 6, costGrowth: 1.07 },
  { id: 'regen', name: '체력 회복', maxLevel: Infinity, unlockStage: 3, costBase: 10, costGrowth: 1.07 },
  { id: 'aspd', name: '공격 속도', maxLevel: 200, unlockStage: 5, costBase: 40, costGrowth: 1.12 },
  { id: 'critRate', name: '치명타 확률', maxLevel: 500, unlockStage: 8, costBase: 60, costGrowth: 1.075 },
  { id: 'critDmg', name: '치명타 피해', maxLevel: Infinity, unlockStage: 12, costBase: 120, costGrowth: 1.075 },
  { id: 'multiShot', name: '연속 베기', maxLevel: 300, unlockStage: 16, costBase: 300, costGrowth: 1.085 },
  // ACT-A5a: dodge is a defensive stat, so it opens right after crit rate (stage 8) and before crit damage (12),
  // when mob hits start to matter. 200 levels × 0.15%p reaches the 30% cap exactly; cost curve sits between crit rate
  // (60 × 1.075) and attack speed (40 × 1.12): level 200 costs ~2.8e10 gold, ~10x less than aspd's last level, which
  // the greedy simulation in tests/balance.test.ts reaches around stage 85-90 (no free early cap, no dead end).
  { id: 'dodge', name: '회피', maxLevel: 200, unlockStage: 10, costBase: 150, costGrowth: 1.1 },
];

export const HERO = {
  atkBase: 10,
  atkGrowth: 1.05,
  hpBase: 120,
  hpGrowth: 1.05,
  regenBase: 2,
  regenGrowth: 1.05,
  aspdBase: 1.0, // attacks per second
  aspdPerLevel: 0.01,
  critRateBase: 0.05,
  critRatePerLevel: 0.001, // +0.1%p
  critDmgBase: 1.5,
  critDmgPerLevel: 0.01, // +1%p
  multiShotPerLevel: 0.001, // chance of a second hit
  dodgePerLevel: 0.0015, // +0.15%p chance to avoid an enemy attack
  dodgeCap: 0.3, // hard ceiling, whatever the level (gear/skills added later can't push past it)
} as const;

/**
 * BAL-02: 24 mobs per stage (was 16). Mob HP is unchanged; gold per mob is ×1.33 (1.5 → 2.0) because
 * time per mob is bound by swing + walk time, so 1.5× the mobs means 1.5× the time per stage.
 * Absolute boss gold (2.0 × 12 = the old 1.5 × 16), offline gold per minute (2.0 × 15 = 1.5 × 20) and
 * passive gold per second (2.0 × 0.3 = 1.5 × 0.4) are unchanged. Boss HP is unchanged too.
 */
export const STAGE = {
  perChapter: 10,
  mobsPerStage: 24,
  /** Mobs that rush in together. More bodies = more for AoE skills to mow down. */
  waveSize: 5,
  mobHpBase: 9,
  mobHpGrowth: 1.17,
  mobAtkBase: 4,
  mobAtkGrowth: 1.13,
  bossHpMul: 20, // ×mobHp
  bossAtkMul: 2.5,
  bossTimeSec: 30,
  goldBase: 2.0,
  goldGrowth: 1.18,
  bossGoldMul: 12, // ×goldPerMob
  bossGemReward: 5,
} as const;

// ---------- new enemies and boss patterns (ACT-A34c) ----------
// All numbers are ours. Kill count and gold per kill stay equal for every kind, so only fight time changes;
// the wave mix is built so the average mob HP multiplier stays ≈ 1 (pace unchanged, see balance.test.ts).

export type EnemyKind = 'melee' | 'ranged' | 'charger';

export interface EnemyKindDef {
  /** × stageInfo().mobHp */
  hpMul: number;
  /** × stageInfo().mobAtk per hit */
  atkMul: number;
  /** × the melee attack interval (bigger = slower). Charger's includes its telegraph. */
  intervalMul: number;
  /** First stage the kind can appear in a wave. */
  unlockStage: number;
  /** Most of this kind in one wave. */
  maxPerWave: number;
  /** × goldPerMob. 1 for all: the same kill count pays the same, pace is kept. */
  goldMul: number;
  /** Charger only: ms of the fan-shaped warning before the shield rush. */
  telegraphMs?: number;
}

export const ENEMY_KINDS: Record<EnemyKind, EnemyKindDef> = {
  // baseline body
  melee: { hpMul: 1, atkMul: 1, intervalMul: 1, unlockStage: 1, maxPerWave: STAGE.waveSize, goldMul: 1 },
  // thin and weak, but it keeps throwing from the back row (several hits over a fight)
  ranged: { hpMul: 0.6, atkMul: 0.7, intervalMul: 1.4, unlockStage: 6, maxPerWave: 2, goldMul: 1 },
  // rare, tanky, one big hit after a readable warning; the 1.8× HP offsets the 0.6× ranged in the average
  charger: { hpMul: 1.8, atkMul: 2.2, intervalMul: 2.4, unlockStage: 12, maxPerWave: 1, goldMul: 1, telegraphMs: 700 },
};

export const ENEMY_MIX = {
  /** Chance a wave slot becomes ranged: starts at base at unlock, +perStage each stage, capped. Melee stays the majority. */
  rangedBase: 0.1,
  rangedPerStage: 0.01,
  rangedCap: 0.3,
  chargerBase: 0.04,
  chargerPerStage: 0.004,
  chargerCap: 0.1,
} as const;

export interface BossPatternDefs {
  /** Floor slam: ink circle on the ground, then damage inside it. */
  slam: { unlockStage: number; dmgMul: number; telegraphMs: number; /** scene px (not core units) */ radiusPx: number; cooldownSec: number };
  /** Ink-seal minions. */
  summon: {
    unlockStage: number;
    count: number;
    cooldownSec: number;
    /** Never spawn past this many enemies alive at once (wave + minions + boss). */
    maxConcurrent: number;
    minionHpMul: number; // × mobHp
    minionAtkMul: number; // × mobAtk
    /** Minions are not real kills: no gold, no kill counters, so summoning can't be farmed. */
    countsAsKill: false;
    goldMul: 0;
  };
  /** One-time rage when boss HP falls to the ratio. */
  enrage: { unlockStage: number; hpRatio: number; atkMul: number; /** × attack interval, <1 = faster */ intervalMul: number };
}

export const BOSS_PATTERNS: BossPatternDefs = {
  // The first bosses have no pattern; they appear one at a time.
  slam: { unlockStage: 10, dmgMul: 1.5, telegraphMs: 900, radiusPx: 90, cooldownSec: 9 },
  summon: { unlockStage: 20, count: 2, cooldownSec: 14, maxConcurrent: 8, minionHpMul: 0.5, minionAtkMul: 0.7, countsAsKill: false, goldMul: 0 },
  enrage: { unlockStage: 30, hpRatio: 0.25, atkMul: 1.3, intervalMul: 0.85 },
};

export const IDLE = {
  minSecToShow: 60,
  maxSec: 12 * 3600,
  /** Estimated mob kills per minute used for offline gold. */
  killsPerMin: 15, // ×goldPerMob = old 20 × 1.5
  gemsPerHour: 2,
  /** Passive income while playing: mob-gold of the best cleared stage per second. */
  passiveMobGoldPerSec: 0.3, // ×goldPerMob = old 0.4 × 1.5
} as const;

export type Rarity = 0 | 1 | 2 | 3 | 4;
export const RARITY_NAMES = ['일반', '고급', '희귀', '영웅', '전설'] as const;
/** Weapon families (WPN-02). Same stats per rarity/tier/level; only name, icon and combat look differ. */
export const WEAPON_FAMILIES = ['sword', 'staff', 'claw'] as const;
export type WeaponFamily = (typeof WEAPON_FAMILIES)[number];
export const FAMILY_NAMES: Record<WeaponFamily, string> = { sword: '검', staff: '봉', claw: '클로' };

/** Base names per rarity: one per icon shape. Tier is appended as a number. */
export const GEAR_BASE_NAMES = {
  weapon: {
    sword: ['먹철 단검', '대나무 닌자도', '물결 카타나', '자운 쌍검', '월백 태도'],
    staff: ['참나무 봉', '청죽봉', '파문 철봉', '자운 철장', '금월 나기나타'],
    claw: ['삼베 철조', '청죽 손갈퀴', '파문 강철조', '자운 쌍조', '금월 용조'],
  },
  armor: ['삼베 닌자복', '초록 경갑', '파문 흉갑', '자운 사무라이 갑주', '금월 대갑'],
} as const;

/** "물결 카타나 3" — tier is 0-based in the key, 1-based in the name. A weapon without a family reads as a sword. */
export function gearName(k: { type: 'weapon' | 'armor'; family?: WeaponFamily; rarity: number; tier: number }): string {
  const base = k.type === 'weapon' ? GEAR_BASE_NAMES.weapon[k.family ?? 'sword'][k.rarity] : GEAR_BASE_NAMES.armor[k.rarity];
  return `${base} ${k.tier + 1}`;
}

export const RARITY_COLORS = ['#b8c0cc', '#5fd068', '#4aa3ff', '#b46bff', '#ffb02e'] as const;

export const GEAR = {
  tiersPerRarity: 4,
  /** Weight per rarity for a single draw (sum need not be 1). */
  rarityWeights: [62, 26, 9, 2.6, 0.4] as const,
  drawCostGem: 30,
  draw10CostGem: 270,
  /** Owned effect (all owned items stack): % atk/hp at level 1, by rarity+tier index. */
  ownedBase: 0.02,
  ownedTierGrowth: 1.25,
  equipMulOfOwned: 3,
  levelBonus: 0.5, // each gear level adds +50% of base effect
  maxLevel: 20,
} as const;

export type SkillId = 'slash' | 'whirl' | 'thunder' | 'rage';

export interface SkillDef {
  id: SkillId;
  name: string;
  desc: string;
  unlockStage: number;
  cooldown: number;
  /** Damage as multiple of attack (per hit). Rage is a buff and uses buff fields. */
  dmgMul: number;
  dmgMulPerLevel: number;
  hits: number;
  buffAtkMul?: number;
  buffDuration?: number;
  costBase: number;
  costGrowth: number;
}

export const SKILLS: readonly SkillDef[] = [
  { id: 'slash', name: '수리검 난무', desc: '적을 꿰뚫는 수리검 세 발을 던진다', unlockStage: 2, cooldown: 6, dmgMul: 4, dmgMulPerLevel: 0.6, hits: 1, costBase: 50, costGrowth: 1.15 },
  { id: 'whirl', name: '그림자 난무', desc: '적 사이를 순간이동하며 여러 번 벤다', unlockStage: 6, cooldown: 10, dmgMul: 1.6, dmgMulPerLevel: 0.25, hits: 5, costBase: 400, costGrowth: 1.15 },
  { id: 'thunder', name: '일섬', desc: '어둠 속 한 줄기 섬광으로 모든 적을 벤다', unlockStage: 11, cooldown: 14, dmgMul: 8, dmgMulPerLevel: 1.2, hits: 1, costBase: 3000, costGrowth: 1.16 },
  { id: 'rage', name: '살기', desc: '살기를 개방해 잠시 공격력이 크게 오른다', unlockStage: 15, cooldown: 25, dmgMul: 0, dmgMulPerLevel: 0, hits: 0, buffAtkMul: 1.5, buffDuration: 8, costBase: 8000, costGrowth: 1.17 },
];

export const RAGE_BUFF_PER_LEVEL = 0.1;
