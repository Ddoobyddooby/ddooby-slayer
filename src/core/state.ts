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
  locked?: boolean; // excluded from bulk upgrade (missing in older saves = unlocked)
}

/** Lifetime activity counters. Quests measure progress against these. */
export interface Counters {
  kills: number;
  bossKills: number;
  upgrades: number;
  skillUps: number;
  draws: number;
  dungeons: number;
  playSec: number;
}

export type CounterId = keyof Counters;

export function emptyCounters(): Counters {
  return { kills: 0, bossKills: 0, upgrades: 0, skillUps: 0, draws: 0, dungeons: 0, playSec: 0 };
}

/** Per-day state: quest baseline + dungeon keys. Rolled over at local midnight. */
export interface DailyState {
  day: string; // local YYYY-M-D
  base: Counters; // counters at the start of the day
  claimed: string[]; // daily quest ids already claimed ('all' = completion bonus)
  keys: { gold: number; gem: number };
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
  counters: Counters;
  /** Empty `day` means "not started yet"; rollDaily() fills it on first tick. */
  daily: DailyState;
  /** Achievement id → number of tiers already claimed. */
  achClaimed: Record<string, number>;
  /** Next gem-dungeon level to challenge (1-based). */
  gemDungeonLevel: number;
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
    counters: emptyCounters(),
    daily: { day: '', base: emptyCounters(), claimed: [], keys: { gold: 0, gem: 0 } },
    achClaimed: {},
    gemDungeonLevel: 1,
  };
}

const SAVE_KEY = 'ddooby-slayer-save-v1';

export function serialize(s: GameState): string {
  return JSON.stringify(s);
}

/**
 * Repair gear entries from a save instead of dropping them: dropping could remove an equipped item,
 * while a repaired entry (level clamped to 1..max, bad copies → 0) is harmless and never upgrades for free.
 * `locked` is kept only when it is literally true.
 */
function sanitizeGear(raw: unknown): Record<string, OwnedGear> {
  const out: Record<string, OwnedGear> = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [id, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!v || typeof v !== 'object') continue;
    const g = v as { level?: unknown; copies?: unknown; locked?: unknown };
    const lv = typeof g.level === 'number' && Number.isFinite(g.level) ? Math.floor(g.level) : 1;
    const cp = typeof g.copies === 'number' && Number.isFinite(g.copies) && g.copies >= 0 ? Math.floor(g.copies) : 0;
    const item: OwnedGear = { level: Math.min(GEAR.maxLevel, Math.max(1, lv)), copies: cp };
    if (g.locked === true) item.locked = true;
    out[id] = item;
  }
  return out;
}

export function deserialize(raw: string, now = Date.now()): GameState {
  const base = newGame(now);
  const d = JSON.parse(raw) as Partial<GameState> & { gold?: unknown };
  const gear = sanitizeGear(d.gear);
  // an equipped id must point at a surviving gear entry of the matching slot, else the slot is empty
  const equipped = { ...base.equipped };
  for (const slot of ['weapon', 'armor'] as const) {
    const id = (d.equipped as Record<string, unknown> | undefined)?.[slot];
    equipped[slot] = typeof id === 'string' && Object.hasOwn(gear, id) && id.split(':')[0] === slot ? id : null;
  }
  return {
    ...base,
    ...d,
    version: 1,
    gold: Big.fromJSON(d.gold),
    statLevels: { ...base.statLevels, ...(d.statLevels ?? {}) },
    skillLevels: { ...base.skillLevels, ...(d.skillLevels ?? {}) },
    gear,
    equipped,
    // saves from before quests existed: seed kills so kill achievements count past play
    counters: { ...base.counters, kills: d.totalKills ?? 0, ...(d.counters ?? {}) },
    daily: d.daily
      ? { ...base.daily, ...d.daily, base: { ...base.counters, ...d.daily.base }, keys: { ...base.daily.keys, ...d.daily.keys } }
      : base.daily,
    achClaimed: d.achClaimed ?? {},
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
