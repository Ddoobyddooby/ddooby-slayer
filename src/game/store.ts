import { loadGame, saveGame, type GameState } from '../core/state';
import { heroStats, type HeroStats } from '../core/formulas';
import type { SkillId } from '../core/balance';
import { rollDaily } from '../core/quests';

/** Runtime-only battle info the scene publishes for the HUD. */
export interface BattleView {
  heroHpRatio: number;
  bossActive: boolean;
  bossTimeLeft: number; // seconds
  bossHpRatio: number;
  skillCooldowns: Record<SkillId, number>; // 0..1 remaining fraction
  rageActive: boolean;
  /** Present while a dungeon run is in progress. */
  dungeon: { title: string; timeLeft: number; hpRatio: number | null } | null;
}

type Listener = () => void;

const storage = (() => {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
})();

class Store {
  state: GameState = (() => {
    const s = loadGame(storage);
    rollDaily(s, Date.now()); // fresh keys/quests right away, not after the first battle tick
    return s;
  })();
  battle: BattleView = {
    heroHpRatio: 1,
    bossActive: false,
    bossTimeLeft: 0,
    bossHpRatio: 1,
    skillCooldowns: { slash: 0, whirl: 0, thunder: 0, rage: 0 },
    rageActive: false,
    dungeon: null,
  };
  private listeners = new Set<Listener>();
  private cachedStats: HeroStats | null = null;
  private cachedRage = false;

  /** Call after any mutation of `state` that the HUD/battle should react to. */
  changed(): void {
    this.cachedStats = null;
    for (const l of this.listeners) l();
    this.scheduleSave();
  }

  private saveTimer: ReturnType<typeof setTimeout> | null = null;

  /**
   * Persist within ~2s of any change. Android can kill the app without firing
   * pagehide, so the 10s interval alone could lose the last few seconds.
   */
  private scheduleSave(): void {
    if (this.saveTimer) return;
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      this.save();
    }, 2000);
  }

  subscribe(l: Listener): () => void {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }

  stats(rage = this.battle.rageActive): HeroStats {
    if (!this.cachedStats || this.cachedRage !== rage) {
      this.cachedStats = heroStats(this.state, rage);
      this.cachedRage = rage;
    }
    return this.cachedStats;
  }

  save(): void {
    saveGame(storage, this.state);
  }

  reset(): void {
    try {
      storage?.removeItem('ddooby-slayer-save-v1');
    } catch {
      // ignore
    }
    location.reload();
  }
}

export const store = new Store();

export function startAutosave(): void {
  setInterval(() => store.save(), 10_000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') store.save();
  });
  window.addEventListener('pagehide', () => store.save());
}
