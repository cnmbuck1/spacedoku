// Retention days, daily/weekly goals, the alien collection, and the easy first levels.
import { describe, expect, it } from 'vitest';
import { visit } from '../src/game/retention';
import { DAILY_REWARD, Goals, WEEKLY_REWARD, dailyGoals, weekStart } from '../src/game/goals';
import { Collection, SPECIES, speciesForLevel, nextUnlock, unlockedBy, unlockedCount } from '../src/game/collection';
import { CAMPAIGN } from '../src/puzzle/campaign';

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } }; };

describe('retention days', () => {
  it('reports each new day once, counted from the first open', () => {
    const s = mem();
    expect(visit(100, s)).toBe(0);
    expect(visit(100, s)).toBeNull();
    expect(visit(101, s)).toBe(1);
    expect(visit(107, s)).toBe(7);
    expect(visit(105, s)).toBeNull(); // clock moved back
  });
});

describe('goals', () => {
  it('picks three different goals per day, the same for everyone, and no 8×8 goal for new players', () => {
    for (let d = 0; d < 60; d++) {
      const g = dailyGoals(d, 0);
      expect(g).toHaveLength(3);
      expect(new Set(g.map((x) => x.kind)).size).toBe(3);
      expect(g.some((x) => x.kind === 'big')).toBe(false);
      expect(dailyGoals(d, 0)).toEqual(g);
    }
  });

  it('pays 1 Hint once all three daily goals are done, and 1 Reveal for the weekly goal, once each', () => {
    const g = new Goals(mem());
    g.roll(10, weekStart(10, 3), 50);
    const rewards: unknown[] = [];
    for (let i = 0; i < 200 && g.dailyDone < 3; i++) {
      rewards.push(...g.record({ type: 'clear', misses: 0, hints: 0, n: 9 }), ...g.record({ type: 'found' }), ...g.record({ type: 'daily' }));
    }
    expect(g.dailyDone).toBe(3);
    expect(rewards).toContainEqual({ kind: 'daily', gift: DAILY_REWARD });
    expect(rewards.filter((r) => (r as { kind: string }).kind === 'daily')).toHaveLength(1);
    for (let i = 0; i < 200; i++) rewards.push(...g.record({ type: 'clear', misses: 0, hints: 0, n: 9 }), ...g.record({ type: 'found' }), ...g.record({ type: 'daily' }));
    expect(rewards.filter((r) => (r as { kind: string }).kind === 'weekly')).toEqual([{ kind: 'weekly', gift: WEEKLY_REWARD }]);
    // A new day: fresh goals, unpaid.
    g.roll(11, weekStart(11, 4), 50);
    expect(g.dailyDone).toBe(0);
    expect(g.week.done).toBe(true); // same week
  });

  it('keeps earned rewards waiting until claimed, across days, and claims each once', () => {
    const store = mem();
    const g = new Goals(store);
    g.roll(10, weekStart(10, 3), 50);
    expect(g.unclaimed).toEqual([]);
    for (let i = 0; i < 200 && g.dailyDone < 3; i++) g.record({ type: 'clear', misses: 0, hints: 0, n: 9 }), g.record({ type: 'found' }), g.record({ type: 'daily' });
    expect(g.waiting('daily')).toBe(true);
    // Still waiting the next day, and after a reload.
    g.roll(11, weekStart(11, 4), 50);
    const again = new Goals(store);
    again.roll(11, weekStart(11, 4), 50);
    expect(again.waiting('daily')).toBe(true);
    const got = again.claim();
    expect(got.filter((r) => r.kind === 'daily')).toEqual([{ kind: 'daily', gift: DAILY_REWARD }]);
    expect(again.unclaimed).toEqual([]);
    expect(again.claim()).toEqual([]);
  });

  it('reads saves from before claiming existed as already collected', () => {
    const store = mem();
    store.setItem('crystalien.goals.v1', JSON.stringify({ day: 10, prog: [9, 9, 9], paid: true, week: 7, wprog: 0, wpaid: false }));
    const g = new Goals(store);
    g.roll(10, 7, 50);
    expect(g.unclaimed).toEqual([]);
  });
});

describe('alien collection', () => {
  it('has 140 species for 1400 levels, one more per boss cleared', () => {
    expect(SPECIES).toHaveLength(140);
    expect(new Set(SPECIES.map((s) => s.name)).size).toBe(140);
    expect(speciesForLevel(1)).toBe(0);
    expect(speciesForLevel(10)).toBe(0);
    expect(speciesForLevel(11)).toBe(1);
    expect(speciesForLevel(200)).toBe(19);
    expect(speciesForLevel(201)).toBe(20);
    expect(speciesForLevel(300)).toBe(29);
    expect(unlockedCount(0)).toBe(1);
    expect(unlockedCount(10)).toBe(2);
    expect(nextUnlock(0)).toEqual({ species: 1, level: 10, done: 0, of: 10 });
    expect(nextUnlock(24)).toEqual({ species: 3, level: 30, done: 4, of: 10 });
    expect(nextUnlock(189)).toEqual({ species: 19, level: 190, done: 9, of: 10 });
    expect(nextUnlock(190)).toEqual({ species: 20, level: 200, done: 0, of: 10 });
    expect(nextUnlock(289)).toEqual({ species: 29, level: 290, done: 9, of: 10 });
    expect(nextUnlock(290)).toEqual({ species: 30, level: 300, done: 0, of: 10 });
    expect(nextUnlock(589)).toEqual({ species: 59, level: 590, done: 9, of: 10 });
    expect(nextUnlock(590)).toEqual({ species: 60, level: 600, done: 0, of: 10 });
    expect(nextUnlock(989)).toEqual({ species: 99, level: 990, done: 9, of: 10 });
    expect(nextUnlock(990)).toEqual({ species: 100, level: 1000, done: 0, of: 10 });
    expect(nextUnlock(1390)).toBeNull();
    expect(speciesForLevel(301)).toBe(30);
    expect(speciesForLevel(600)).toBe(59);
    expect(unlockedCount(200)).toBe(21);
    expect(unlockedCount(300)).toBe(31);
    expect(unlockedCount(600)).toBe(61);
    expect(unlockedCount(1000)).toBe(101);
    expect(unlockedCount(1400)).toBe(140);
    expect(speciesForLevel(601)).toBe(60);
    expect(speciesForLevel(1000)).toBe(99);
    expect(unlockedBy(200, 199)).toBe(20); // clearing level 200 now finds the first summit species
    expect(unlockedBy(10, 9)).toBe(1);
    expect(unlockedBy(10, 10)).toBeNull(); // replaying a cleared boss
    expect(unlockedBy(300, 299)).toBe(30); // clearing level 300 now finds the first plateau species
    expect(unlockedBy(600, 599)).toBe(60); // clearing level 600 now finds the first frontier species
    expect(unlockedBy(1000, 999)).toBe(100); // clearing level 1000 now finds the first species past the gate
    expect(unlockedBy(1400, 1399)).toBeNull(); // the last boss has no next species
    expect(unlockedBy(15, 14)).toBeNull();
  });

  it('counts aliens found per species', () => {
    const c = new Collection(mem());
    c.add(0); c.add(0); c.add(3);
    expect(c.count(0)).toBe(2);
    expect(c.total).toBe(3);
  });
});

describe('first session', () => {
  it('levels 1–5 are easy wins: small boards at the lowest grades, no boss', () => {
    for (const l of CAMPAIGN.slice(0, 5)) {
      expect(l.n).toBeLessThanOrEqual(7);
      expect(l.grade).toBeLessThanOrEqual(2);
      expect(l.boss).toBe(false);
    }
  });
});

import { planReminders } from '../src/game/reminders';

describe('reminders', () => {
  const base = { today: 50, dailyNumber: (d: number) => d + 1 };
  it('warns at 7 PM only when the streak would really end, then one morning reminder a day for three days', () => {
    const r = planReminders({ ...base, now: new Date(2027, 0, 5, 10), solvedToday: false, streak: 4, endsTonight: true });
    expect(r.map((x) => [x.at.getDate(), x.at.getHours()])).toEqual([[5, 19], [6, 9], [7, 9], [8, 9]]);
    expect(r[0].body).toContain('4-day');
    const covered = planReminders({ ...base, now: new Date(2027, 0, 5, 10), solvedToday: false, streak: 4, endsTonight: false });
    expect(covered.map((x) => x.at.getDate())).toEqual([6, 7, 8]); // a freeze covers today: no warning
    expect(covered[0].body).toContain('4-day');
    const late = planReminders({ ...base, now: new Date(2027, 0, 5, 20), solvedToday: false, streak: 4, endsTonight: true });
    expect(late.map((x) => x.at.getDate())).toEqual([6, 7, 8]);
    const solved = planReminders({ ...base, now: new Date(2027, 0, 5, 10), solvedToday: true, streak: 5, endsTonight: false });
    expect(solved[0].body).toContain('Daily #52');
    expect(solved[0].body).toContain('5-day');
  });
});
