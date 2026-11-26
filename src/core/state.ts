import { Big } from './bignum';
import { GEAR, SKILLS, STATS, type Rarity, type SkillId, type StatId } from './balance';

export type GearType = 'weapon' | 'armor';

export interface GearKey {
  type: GearType;
  rarity: Rarity;
  tier: number; // 0..tiersPerRarity-1
}

export interface OwnedGear {
  level: number; // >= 1
  copies: number; // spare duplicates usable for leveling
}

export interface GameState {
  version: 1;
  gold: Big;
  gems: number;
  /** 1-based stage currently being fought. */
  stage: number;
  /** Highest stage whose boss was beaten + 1 (i.e. best reachable stage). */
  bestStage: number;
  /** Mobs killed in the current stage run (resets on boss). */
  stageKills: number;
  /** When true, boss is auto-challenged once the kill quota is met. */
  autoBoss: boolean;
  statLevels: Record<StatId, number>;
  skillLevels: Record<SkillId, number>;
  gear: Record<string, OwnedGear>;
  equipped: Record<GearType, string | null>;
  lastSeen: number; // epoch ms
  totalKills: number;
}

export function gearId(k: GearKey): string {
  return `${k.type}:${k.rarity}:${k.tier}`;
}

export function parseGearId(id: string): GearKey {
  const [type, r, t] = id.split(':');
  return { type: type as GearType, rarity: Number(r) as Rarity, tier: Number(t) };
}

export function newGame(now = Date.now()): GameState {
  const statLevels = Object.fromEntries(STATS.map((s) => [s.id, 0])) as Record<StatId, number>;
  const skillLevels = Object.fromEntries(SKILLS.map((s) => [s.id, 0])) as Record<SkillId, number>;
  return {
    version: 1,
    gold: Big.ZERO,
    gems: 90,
    stage: 1,
    bestStage: 1,
    stageKills: 0,
    autoBoss: true,
    statLevels,
    skillLevels,
    gear: {},
    equipped: { weapon: null, armor: null },
    lastSeen: now,
    totalKills: 0,
  };
}

const SAVE_KEY = 'ddooby-slayer-save-v1';

export function serialize(s: GameState): string {
  return JSON.stringify(s);
}

export function deserialize(raw: string, now = Date.now()): GameState {
  const base = newGame(now);
  const d = JSON.parse(raw) as Partial<GameState> & { gold?: unknown };
  return {
    ...base,
    ...d,
    version: 1,
    gold: Big.fromJSON(d.gold),
    statLevels: { ...base.statLevels, ...(d.statLevels ?? {}) },
    skillLevels: { ...base.skillLevels, ...(d.skillLevels ?? {}) },
    gear: d.gear ?? {},
    equipped: { ...base.equipped, ...(d.equipped ?? {}) },
  };
}

export function loadGame(storage: Pick<Storage, 'getItem'> | undefined, now = Date.now()): GameState {
  try {
    const raw = storage?.getItem(SAVE_KEY);
    if (raw) return deserialize(raw, now);
  } catch {
    // corrupted or unavailable storage → fresh game
  }
  return newGame(now);
}

export function saveGame(storage: Pick<Storage, 'setItem'> | undefined, s: GameState, now = Date.now()): void {
  s.lastSeen = now;
  try {
    storage?.setItem(SAVE_KEY, serialize(s));
  } catch {
    // storage full/blocked: the game keeps running in memory
  }
}

export function clampGearLevel(level: number): number {
  return Math.min(GEAR.maxLevel, Math.max(1, level));
}
