import { GEAR, STAGE, WEAPON_FAMILIES, type Rarity, type SkillId, type StatId } from './balance';
import type { Big } from './bignum';
import {
  affordableLevels,
  gearEffect,
  idleReward,
  passiveGoldPerSec,
  skillCost,
  skillUnlocked,
  stageInfo,
  statCostN,
  statDef,
  type IdleReward,
  type Rng,
} from './formulas';
import { gearId, parseGearId, type GameState, type GearKey, type GearType } from './state';

/** Buy up to `count` levels of a stat (Infinity = max affordable). Returns levels bought. */
export function upgradeStat(s: GameState, id: StatId, count: number): number {
  const d = statDef(id);
  if (s.bestStage < d.unlockStage) return 0;
  const n = affordableLevels(id, s.statLevels[id], s.gold, count);
  if (n <= 0) return 0;
  s.gold = s.gold.sub(statCostN(id, s.statLevels[id], n));
  if (s.gold.isNeg()) s.gold = s.gold.mul(0); // guard float drift
  s.statLevels[id] += n;
  s.counters.upgrades += n;
  return n;
}

export function learnSkill(s: GameState, id: SkillId): boolean {
  if (!skillUnlocked(s, id)) return false;
  const cost = skillCost(id, s.skillLevels[id]);
  if (s.gold.cmp(cost) < 0) return false;
  s.gold = s.gold.sub(cost);
  s.skillLevels[id] += 1;
  s.counters.skillUps += 1;
  return true;
}

export function rollRarity(rng: Rng): Rarity {
  const total = GEAR.rarityWeights.reduce((a, b) => a + b, 0);
  let r = rng() * total;
  for (let i = 0; i < GEAR.rarityWeights.length; i++) {
    r -= GEAR.rarityWeights[i];
    if (r < 0) return i as Rarity;
  }
  return 0;
}

export function rollGear(rng: Rng): GearKey {
  const type: GearType = rng() < 0.5 ? 'weapon' : 'armor';
  const rarity = rollRarity(rng);
  const tier = Math.floor(rng() * GEAR.tiersPerRarity);
  // weapon family is uniform and independent of rarity (rarity odds are unchanged)
  if (type === 'weapon') return { type, family: WEAPON_FAMILIES[Math.floor(rng() * WEAPON_FAMILIES.length)], rarity, tier };
  return { type, rarity, tier };
}

export function addGear(s: GameState, k: GearKey): { id: string; isNew: boolean } {
  const id = gearId(k);
  const owned = s.gear[id];
  if (owned) {
    owned.copies += 1;
    return { id, isNew: false };
  }
  s.gear[id] = { level: 1, copies: 0 };
  autoEquipIfBetter(s, k.type);
  return { id, isNew: true };
}

/** Draw `count` gear for gems. Returns null when not enough gems. */
export function drawGear(s: GameState, count: 1 | 10, rng: Rng): GearKey[] | null {
  const cost = count === 10 ? GEAR.draw10CostGem : GEAR.drawCostGem;
  if (s.gems < cost) return null;
  s.gems -= cost;
  s.counters.draws += count;
  const out: GearKey[] = [];
  for (let i = 0; i < count; i++) {
    const k = rollGear(rng);
    addGear(s, k);
    out.push(k);
  }
  return out;
}

export function gearLevelUpCost(level: number): number {
  return level; // copies needed: 1, 2, 3, ...
}

/** Single rule for "can this piece level up now": valid integer level/copies and enough copies. */
function canLevelUp(g: { level: number; copies: number } | undefined): boolean {
  if (!g) return false;
  if (!Number.isInteger(g.level) || g.level < 1 || g.level >= GEAR.maxLevel) return false;
  if (!Number.isInteger(g.copies) || g.copies < 0) return false;
  return g.copies >= gearLevelUpCost(g.level);
}

export function levelUpGear(s: GameState, id: string): boolean {
  const g = s.gear[id];
  if (!g || !canLevelUp(g)) return false;
  const cost = gearLevelUpCost(g.level);
  g.copies -= cost;
  g.level += 1;
  return true;
}

export function toggleGearLock(s: GameState, id: string): boolean {
  const g = s.gear[id];
  if (!g) return false;
  g.locked = !g.locked;
  return g.locked;
}

export function canUpgradeAnyGear(s: GameState): boolean {
  return Object.values(s.gear).some((g) => !g.locked && canLevelUp(g));
}

/**
 * Level up every unlocked piece as far as its own duplicates allow. Each piece only spends its own
 * copies, so the result doesn't depend on order; we still go rarity/tier high → low so the order is
 * deterministic and stable. Equipment is never changed here (use equipBest).
 */
export function upgradeAllGear(s: GameState): { items: number; levels: number } {
  let items = 0;
  let levels = 0;
  const ids = Object.keys(s.gear).sort((a, b) => {
    const ka = parseGearId(a);
    const kb = parseGearId(b);
    return kb.rarity - ka.rarity || kb.tier - ka.tier || a.localeCompare(b);
  });
  for (const id of ids) {
    if (s.gear[id].locked) continue;
    let gained = 0;
    // bounded: a piece can never gain more than maxLevel levels
    while (gained < GEAR.maxLevel && levelUpGear(s, id)) gained++;
    if (gained > 0) {
      items++;
      levels += gained;
    }
  }
  return { items, levels };
}

export function equipGear(s: GameState, id: string): boolean {
  if (!s.gear[id]) return false;
  s.equipped[parseGearId(id).type] = id;
  return true;
}

function autoEquipIfBetter(s: GameState, type: GearType): void {
  let best: string | null = s.equipped[type];
  let bestVal = best && s.gear[best] ? gearEffect(parseGearId(best), s.gear[best].level, true) : -1;
  for (const [id, g] of Object.entries(s.gear)) {
    const k = parseGearId(id);
    if (k.type !== type) continue;
    const v = gearEffect(k, g.level, true);
    if (v > bestVal) {
      best = id;
      bestVal = v;
    }
  }
  s.equipped[type] = best;
}

export function equipBest(s: GameState): void {
  autoEquipIfBetter(s, 'weapon');
  autoEquipIfBetter(s, 'armor');
}

// ---------- stage progression ----------

export function mobKilled(s: GameState): void {
  const info = stageInfo(s.stage);
  s.gold = s.gold.add(info.goldPerMob);
  s.stageKills = Math.min(STAGE.mobsPerStage, s.stageKills + 1);
  s.totalKills += 1;
  s.counters.kills += 1;
}

export function bossReady(s: GameState): boolean {
  return s.stageKills >= STAGE.mobsPerStage;
}

export function bossKilled(s: GameState): void {
  const info = stageInfo(s.stage);
  s.gold = s.gold.add(info.goldPerBoss);
  s.gems += STAGE.bossGemReward;
  s.counters.bossKills += 1;
  s.stage += 1;
  s.bestStage = Math.max(s.bestStage, s.stage);
  s.stageKills = 0;
}

/** Boss timed out or hero died during boss: stay on stage and farm, stop auto-challenging. */
export function bossFailed(s: GameState): void {
  s.stageKills = 0;
  s.autoBoss = false;
}

/** Hero died to normal mobs: drop back one stage to farm. */
export function heroDied(s: GameState): void {
  s.stage = Math.max(1, s.stage - 1);
  s.stageKills = 0;
  s.autoBoss = false;
}

/** Add passive income for `seconds` of play time. Returns the amount added. */
export function tickPassive(s: GameState, seconds: number): Big {
  const amount = passiveGoldPerSec(s).mul(seconds);
  s.gold = s.gold.add(amount);
  s.counters.playSec += seconds;
  return amount;
}

export function claimIdle(s: GameState, now: number, multiplier = 1): IdleReward | null {
  const r = idleReward(s, now);
  if (!r) return null;
  grantIdle(s, r, now, multiplier);
  return r;
}

/**
 * Grant a reward computed earlier (when the popup opened). Autosave refreshes
 * lastSeen while the popup is open, so recomputing at claim time would yield 0.
 */
export function grantIdle(s: GameState, r: IdleReward, now: number, multiplier = 1): void {
  s.gold = s.gold.add(r.gold.mul(multiplier));
  s.gems += r.gems * multiplier;
  s.lastSeen = now;
}
