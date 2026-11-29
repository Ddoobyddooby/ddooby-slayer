import { describe, expect, it } from 'vitest';
import { Big } from '../src/core/bignum';
import { mobKilled, upgradeStat } from '../src/core/actions';
import { DUNGEON, enterGold, finishGem, finishGold, gemDungeonInfo, goldDungeonInfo } from '../src/core/dungeon';
import {
  ACHIEVEMENTS,
  DAILY_ALL_GEMS,
  DAILY_QUESTS,
  achievementView,
  claimAchievement,
  claimDaily,
  claimableCount,
  dailyAllView,
  dailyViews,
  rollDaily,
} from '../src/core/quests';
import { deserialize, newGame, serialize } from '../src/core/state';

const DAY1 = new Date(2026, 10, 27, 10).getTime();
const DAY2 = new Date(2026, 10, 28, 0, 5).getTime();

describe('daily quests', () => {
  it('measures progress from the start of the day and resets at midnight', () => {
    const s = newGame(DAY1);
    s.counters.kills = 1000; // kills before today don't count
    rollDaily(s, DAY1);
    for (let i = 0; i < 450; i++) mobKilled(s);
    const kill = dailyViews(s).find((q) => q.id === 'd-kill')!;
    expect(kill.done).toBe(true);

    const gems = s.gems;
    expect(claimDaily(s, 'd-kill')).toBe(20);
    expect(claimDaily(s, 'd-kill')).toBe(0); // only once
    expect(s.gems).toBe(gems + 20);

    expect(rollDaily(s, DAY1 + 3600_000)).toBe(false);
    expect(rollDaily(s, DAY2)).toBe(true);
    expect(dailyViews(s).find((q) => q.id === 'd-kill')!.progress).toBe(0);
    expect(s.daily.keys).toEqual({ gold: DUNGEON.keysPerDay, gem: DUNGEON.keysPerDay });
  });

  it('pays the completion bonus only after every daily is claimed', () => {
    const s = newGame(DAY1);
    rollDaily(s, DAY1);
    expect(claimDaily(s, 'all')).toBe(0);
    for (const q of DAILY_QUESTS) s.counters[q.counter] += q.goal;
    for (const q of DAILY_QUESTS) claimDaily(s, q.id);
    expect(dailyAllView(s).done).toBe(true);
    expect(claimDaily(s, 'all')).toBe(DAILY_ALL_GEMS);
  });

  it('counts real actions', () => {
    const s = newGame(DAY1);
    rollDaily(s, DAY1);
    s.gold = Big.of(1e9);
    upgradeStat(s, 'atk', 10);
    expect(dailyViews(s).find((q) => q.id === 'd-up')!.progress).toBe(10);
  });
});

describe('achievements', () => {
  it('climb tiers with growing goals and rewards', () => {
    const s = newGame(DAY1);
    const a = ACHIEVEMENTS.find((x) => x.id === 'a-kill')!;
    s.counters.kills = 350;
    const first = achievementView(s, a);
    expect(first.goal).toBe(150);
    const g1 = claimAchievement(s, 'a-kill');
    const second = achievementView(s, a);
    expect(second.goal).toBe(300);
    const g2 = claimAchievement(s, 'a-kill');
    expect(g2).toBeGreaterThan(g1);
    expect(achievementView(s, a).done).toBe(false); // 600 > 350
    expect(claimAchievement(s, 'a-kill')).toBe(0);
  });

  it('badge counts claimable rewards', () => {
    const s = newGame(DAY1);
    rollDaily(s, DAY1);
    expect(claimableCount(s)).toBe(0);
    s.bestStage = 6; // stage 5 cleared
    expect(claimableCount(s)).toBe(1);
  });
});

describe('dungeons', () => {
  it('gold cave spends a key on entry and pays per kill', () => {
    const s = newGame(DAY1);
    rollDaily(s, DAY1);
    s.bestStage = 20;
    expect(enterGold(s)).toBe(true);
    expect(enterGold(s)).toBe(true);
    expect(enterGold(s)).toBe(false); // out of keys
    const before = s.gold;
    const got = finishGold(s, 10);
    expect(got.ratio(goldDungeonInfo(s).goldPerKill)).toBeCloseTo(10);
    expect(s.gold.gte(before.add(got))).toBe(true);
    expect(s.counters.dungeons).toBe(1);
  });

  it('gem mine spends a key only on clear and then levels up', () => {
    const s = newGame(DAY1);
    rollDaily(s, DAY1);
    const gems = s.gems;
    expect(finishGem(s, false)).toBe(0);
    expect(s.daily.keys.gem).toBe(DUNGEON.keysPerDay);
    const reward = finishGem(s, true);
    expect(reward).toBe(gemDungeonInfo(1).gems);
    expect(s.gems).toBe(gems + reward);
    expect(s.gemDungeonLevel).toBe(2);
    expect(gemDungeonInfo(2).bossHp.gte(gemDungeonInfo(1).bossHp)).toBe(true);
    expect(gemDungeonInfo(2).gems).toBeGreaterThan(gemDungeonInfo(1).gems);
  });
});

describe('save compatibility', () => {
  it('old saves without quest data load with defaults', () => {
    const old = JSON.parse(serialize(newGame(DAY1)));
    delete old.counters;
    delete old.daily;
    delete old.achClaimed;
    delete old.gemDungeonLevel;
    old.totalKills = 500;
    const s = deserialize(JSON.stringify(old), DAY1);
    expect(s.counters.kills).toBe(500);
    expect(s.gemDungeonLevel).toBe(1);
    expect(rollDaily(s, DAY1)).toBe(true);
    expect(dailyViews(s).every((q) => q.progress === 0)).toBe(true);
  });
});
