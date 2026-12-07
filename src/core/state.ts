import { Big } from './bignum';
import { GEAR, SKILLS, STATS, WEAPON_FAMILIES, type Rarity, type SkillId, type StatId, type WeaponFamily } from './balance';

export { WEAPON_FAMILIES, type WeaponFamily };

export type GearType = 'weapon' | 'armor';

export interface GearKey {
  type: GearType;
  family?: WeaponFamily; // weapons only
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

/** Weapon ids are `weapon:<family>:<rarity>:<tier>`, armor ids stay `armor:<rarity>:<tier>`. */
export function gearId(k: GearKey): string {
  return k.type === 'weapon' ? `weapon:${k.family ?? 'sword'}:${k.rarity}:${k.tier}` : `armor:${k.rarity}:${k.tier}`;
}

const isFamily = (v: string): v is WeaponFamily => (WEAPON_FAMILIES as readonly string[]).includes(v);
const isIndex = (v: string, n: number): boolean => /^\d+$/.test(v) && Number(v) < n;

/**
 * Strict parse of a current or legacy (pre-WPN-02 `weapon:<rarity>:<tier>`) gear id.
 * Legacy weapons map rarity 0–3 → sword, rarity 4 (the old naginata) → staff. The branch uses the parsed number,
 * so `weapon:04:1` behaves like `weapon:4:1`; gearId() of the result is the normalized key. Anything malformed → null.
 */
export function tryParseGearId(id: string): GearKey | null {
  const p = id.split(':');
  const ok = (r: string, t: string) => isIndex(r, 5) && isIndex(t, GEAR.tiersPerRarity);
  if (p[0] === 'armor' && p.length === 3 && ok(p[1], p[2])) return { type: 'armor', rarity: Number(p[1]) as Rarity, tier: Number(p[2]) };
  if (p[0] === 'weapon' && p.length === 4 && isFamily(p[1]) && ok(p[2], p[3])) {
    return { type: 'weapon', family: p[1], rarity: Number(p[2]) as Rarity, tier: Number(p[3]) };
  }
  if (p[0] === 'weapon' && p.length === 3 && ok(p[1], p[2])) {
    const rarity = Number(p[1]);
    return { type: 'weapon', family: rarity === 4 ? 'staff' : 'sword', rarity: rarity as Rarity, tier: Number(p[2]) };
  }
  return null;
}

/** For ids that were validated on load. */
export function parseGearId(id: string): GearKey {
  return tryParseGearId(id) ?? { type: 'armor', rarity: 0, tier: 0 };
}

/** Rarity (0–4) of the equipped weapon; 0 when nothing valid is equipped. */
export function equippedWeaponRarity(s: GameState): number {
  const id = s.equipped.weapon;
  return (id && tryParseGearId(id)?.rarity) || 0;
}

/** Family of the equipped weapon (combat look); a sword when nothing is equipped. */
export function equippedWeaponFamily(s: GameState): WeaponFamily {
  const id = s.equipped.weapon;
  return (id && tryParseGearId(id)?.family) || 'sword';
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
 *
 * Ids are also migrated to the canonical form (legacy `weapon:r:t` → `weapon:sword|staff:r:t`) and ids that don't
 * parse (unknown family, out-of-range rarity/tier, bad type) are dropped. If a legacy entry and a current entry map
 * to the same id, the one with the higher level wins, then the one with more copies (copies are never summed);
 * `locked` is kept if either side had it, so a lock is never lost. Already-canonical ids map to themselves, so
 * loading twice gives the same result.
 */
function sanitizeGear(raw: unknown): Record<string, OwnedGear> {
  const out: Record<string, OwnedGear> = {};
  const canonical = new Set<string>(); // ids whose source key was already in the current format
  if (!raw || typeof raw !== 'object') return out;
  for (const [rawId, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!v || typeof v !== 'object') continue;
    const key = tryParseGearId(rawId);
    if (!key) continue;
    const id = gearId(key);
    const g = v as { level?: unknown; copies?: unknown; locked?: unknown };
    const lv = typeof g.level === 'number' && Number.isFinite(g.level) ? Math.floor(g.level) : 1;
    const cp = typeof g.copies === 'number' && Number.isFinite(g.copies) && g.copies >= 0 ? Math.floor(g.copies) : 0;
    const item: OwnedGear = { level: Math.min(GEAR.maxLevel, Math.max(1, lv)), copies: cp };
    if (g.locked === true) item.locked = true;
    const prev = out[id];
    if (prev) {
      const isCanon = rawId === id;
      const wasCanon = canonical.has(id);
      const keepNew =
        item.level !== prev.level ? item.level > prev.level : item.copies !== prev.copies ? item.copies > prev.copies : isCanon && !wasCanon;
      const winner = keepNew ? item : prev;
      if (item.locked || prev.locked) winner.locked = true;
      out[id] = winner;
      if (isCanon) canonical.add(id);
      continue;
    }
    out[id] = item;
    if (rawId === id) canonical.add(id);
  }
  return out;
}

/** Stat levels from a save must be finite integers in 0..maxLevel; anything else (string, NaN, ±Infinity, negative, fractional) is repaired. */
function sanitizeStatLevels(base: Record<StatId, number>, raw: unknown): Record<StatId, number> {
  const out = { ...base };
  if (raw === null || typeof raw !== 'object') return out;
  const src = raw as Record<string, unknown>;
  for (const st of STATS) {
    const v = src[st.id];
    if (typeof v !== 'number') continue; // missing or non-number ("oops", "10") → default 0
    if (!Number.isFinite(v)) continue; // ±Infinity (e.g. JSON 1e309) is corrupt → default 0, never a free max
    out[st.id] = Math.min(st.maxLevel, Math.max(0, Math.floor(v)));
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
    const key = typeof id === 'string' ? tryParseGearId(id) : null; // legacy weapon ids map to their new id
    const cid = key ? gearId(key) : null;
    equipped[slot] = cid !== null && key!.type === slot && Object.hasOwn(gear, cid) ? cid : null;
  }
  return {
    ...base,
    ...d,
    version: 1,
    gold: Big.fromJSON(d.gold),
    statLevels: sanitizeStatLevels(base.statLevels, d.statLevels),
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
