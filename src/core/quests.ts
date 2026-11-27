import { DUNGEON } from './dungeon';
import { emptyCounters, type CounterId, type GameState } from './state';

// ---------- definitions ----------

export interface DailyQuest {
  id: string;
  counter: CounterId;
  goal: number;
  gems: number;
  label: string;
}

/** Reset every local midnight. Progress = counters now − counters at day start. */
export const DAILY_QUESTS: readonly DailyQuest[] = [
  { id: 'd-kill', counter: 'kills', goal: 300, gems: 20, label: '몬스터 300마리 처치' },
  { id: 'd-boss', counter: 'bossKills', goal: 3, gems: 20, label: '보스 3마리 처치' },
  { id: 'd-up', counter: 'upgrades', goal: 30, gems: 15, label: '스탯 30회 강화' },
  { id: 'd-skill', counter: 'skillUps', goal: 3, gems: 15, label: '스킬 3회 강화' },
  { id: 'd-dungeon', counter: 'dungeons', goal: 2, gems: 20, label: '던전 2회 도전' },
  { id: 'd-play', counter: 'playSec', goal: 15 * 60, gems: 15, label: '15분 플레이' },
];
export const DAILY_ALL_ID = 'all';
export const DAILY_ALL_GEMS = 50;

type Metric = CounterId | 'bestStage';

export interface Achievement {
  id: string;
  metric: Metric;
  /** Goal of tier t (0-based). Strictly increasing. */
  goal: (t: number) => number;
  gems: (t: number) => number;
  label: (goal: number) => string;
}

/** Endless tiered goals: claiming one tier reveals the next, bigger one. */
export const ACHIEVEMENTS: readonly Achievement[] = [
  {
    id: 'a-stage',
    metric: 'bestStage',
    goal: (t) => 5 * (t + 1) + 1, // bestStage is "next stage", so clearing 5 → bestStage 6
    gems: (t) => 30 + 5 * t,
    label: (g) => `스테이지 ${g - 1} 클리어`,
  },
  {
    id: 'a-kill',
    metric: 'kills',
    goal: (t) => Math.round(100 * Math.pow(2, t)),
    gems: (t) => 20 + 10 * t,
    label: (g) => `몬스터 ${g.toLocaleString('en-US')}마리 처치`,
  },
  {
    id: 'a-boss',
    metric: 'bossKills',
    goal: (t) => Math.round(5 * Math.pow(2, t)),
    gems: (t) => 25 + 10 * t,
    label: (g) => `보스 ${g.toLocaleString('en-US')}마리 처치`,
  },
  {
    id: 'a-draw',
    metric: 'draws',
    goal: (t) => Math.round(10 * Math.pow(2, t)),
    gems: (t) => 30 + 10 * t,
    label: (g) => `장비 ${g.toLocaleString('en-US')}회 소환`,
  },
  {
    id: 'a-dungeon',
    metric: 'dungeons',
    goal: (t) => Math.round(5 * Math.pow(2, t)),
    gems: (t) => 30 + 10 * t,
    label: (g) => `던전 ${g.toLocaleString('en-US')}회 도전`,
  },
];

// ---------- counters ----------

export function bump(s: GameState, id: CounterId, n = 1): void {
  s.counters[id] += n;
}

// ---------- daily ----------

export function dayKey(now: number): string {
  const d = new Date(now);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

/** Start a new day if the date changed. Returns true when it rolled over. */
export function rollDaily(s: GameState, now: number): boolean {
  const day = dayKey(now);
  if (s.daily.day === day) return false;
  s.daily = {
    day,
    base: { ...emptyCounters(), ...s.counters },
    claimed: [],
    keys: { gold: DUNGEON.keysPerDay, gem: DUNGEON.keysPerDay },
  };
  return true;
}

export interface QuestView {
  id: string;
  label: string;
  progress: number;
  goal: number;
  gems: number;
  done: boolean;
  claimed: boolean;
}

export function dailyViews(s: GameState): QuestView[] {
  return DAILY_QUESTS.map((q) => {
    const progress = Math.max(0, s.counters[q.counter] - s.daily.base[q.counter]);
    return {
      id: q.id,
      label: q.label,
      progress: Math.min(progress, q.goal),
      goal: q.goal,
      gems: q.gems,
      done: progress >= q.goal,
      claimed: s.daily.claimed.includes(q.id),
    };
  });
}

export function dailyAllView(s: GameState): QuestView {
  const n = DAILY_QUESTS.filter((q) => s.daily.claimed.includes(q.id)).length;
  return {
    id: DAILY_ALL_ID,
    label: '일일 퀘스트 모두 완료',
    progress: n,
    goal: DAILY_QUESTS.length,
    gems: DAILY_ALL_GEMS,
    done: n >= DAILY_QUESTS.length,
    claimed: s.daily.claimed.includes(DAILY_ALL_ID),
  };
}

export function claimDaily(s: GameState, id: string): number {
  const v = id === DAILY_ALL_ID ? dailyAllView(s) : dailyViews(s).find((q) => q.id === id);
  if (!v || !v.done || v.claimed) return 0;
  s.daily.claimed.push(id);
  s.gems += v.gems;
  return v.gems;
}

// ---------- achievements ----------

function metricValue(s: GameState, m: Metric): number {
  return m === 'bestStage' ? s.bestStage : s.counters[m];
}

export function achievementView(s: GameState, a: Achievement): QuestView {
  const tier = s.achClaimed[a.id] ?? 0;
  const goal = a.goal(tier);
  const progress = metricValue(s, a.metric);
  return {
    id: a.id,
    label: a.label(goal),
    progress: Math.min(progress, goal),
    goal,
    gems: a.gems(tier),
    done: progress >= goal,
    claimed: false,
  };
}

export function claimAchievement(s: GameState, id: string): number {
  const a = ACHIEVEMENTS.find((x) => x.id === id);
  if (!a) return 0;
  const v = achievementView(s, a);
  if (!v.done) return 0;
  s.achClaimed[id] = (s.achClaimed[id] ?? 0) + 1;
  s.gems += v.gems;
  return v.gems;
}

/** Number of rewards waiting to be claimed (for the tab badge). */
export function claimableCount(s: GameState): number {
  const daily = [...dailyViews(s), dailyAllView(s)].filter((v) => v.done && !v.claimed).length;
  const ach = ACHIEVEMENTS.filter((a) => achievementView(s, a).done).length;
  return daily + ach;
}
