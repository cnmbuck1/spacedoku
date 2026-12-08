// Daily and weekly goals (Chris, 2026-12-08). Three small goals a day and one bigger goal a week, picked from the
// date so every player gets the same ones. Rewards stay modest (Chris: freebies were getting generous): finishing
// all three daily goals gives 1 Hint, and the weekly goal gives 1 Reveal. No DOM here, so it is unit tested.

import type { HintCounts } from './wallet';

export type GoalKind = 'clear' | 'clean' | 'nohint' | 'aliens' | 'daily' | 'big';
export interface GoalDef { kind: GoalKind; target: number; text: string }

export const DAILY_POOL: GoalDef[] = [
  { kind: 'clear', target: 2, text: 'Clear 2 levels' },
  { kind: 'clear', target: 3, text: 'Clear 3 levels' },
  { kind: 'clean', target: 1, text: 'Clear a level with no misses' },
  { kind: 'clean', target: 2, text: 'Clear 2 levels with no misses' },
  { kind: 'nohint', target: 1, text: 'Clear a level without a Hint or Reveal' },
  { kind: 'aliens', target: 20, text: 'Find 20 aliens' },
  { kind: 'aliens', target: 30, text: 'Find 30 aliens' },
  { kind: 'daily', target: 1, text: "Solve today's Daily Puzzle" },
  { kind: 'big', target: 1, text: 'Clear an 8×8 board or bigger' },
];

export const WEEKLY_POOL: GoalDef[] = [
  { kind: 'clear', target: 15, text: 'Clear 15 levels this week' },
  { kind: 'aliens', target: 120, text: 'Find 120 aliens this week' },
  { kind: 'daily', target: 4, text: 'Solve the Daily Puzzle 4 days this week' },
  { kind: 'clean', target: 8, text: 'Clear 8 levels with no misses this week' },
];

/** All three daily goals done. */
export const DAILY_REWARD: HintCounts = { eliminate: 1, alien: 0 };
/** The weekly goal done. */
export const WEEKLY_REWARD: HintCounts = { eliminate: 0, alien: 1 };

/** Monday of the week holding `day` (weekday: Sunday = 0, as dayDate gives it). */
export function weekStart(day: number, weekday: number): number { return day - ((weekday + 6) % 7); }

/** A small deterministic shuffle per day, so goals look random but are the same for every player. */
function rand(seed: number) {
  let x = (seed * 2654435761) >>> 0;
  return () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; };
}

/** Today's three goals: different kinds, and no 'big' goal before the player has reached 8×8 boards. */
export function dailyGoals(day: number, maxLevel: number): GoalDef[] {
  const pool = DAILY_POOL.filter((g) => g.kind !== 'big' || maxLevel >= 10);
  const r = rand(day + 7919);
  const order = pool.map((g) => ({ g, k: r() })).sort((a, b) => a.k - b.k).map((x) => x.g);
  const out: GoalDef[] = [];
  for (const g of order) if (!out.some((o) => o.kind === g.kind) && out.length < 3) out.push(g);
  return out;
}

export function weeklyGoal(week: number): GoalDef {
  return WEEKLY_POOL[((Math.floor(week / 7) % WEEKLY_POOL.length) + WEEKLY_POOL.length) % WEEKLY_POOL.length];
}

/** What happened, as goals count it. */
export type GoalEvent =
  | { type: 'clear'; misses: number; hints: number; n: number }
  | { type: 'found' }
  | { type: 'daily' };

function counts(g: GoalDef, e: GoalEvent): number {
  switch (g.kind) {
    case 'clear': return e.type === 'clear' ? 1 : 0;
    case 'clean': return e.type === 'clear' && e.misses === 0 ? 1 : 0;
    case 'nohint': return e.type === 'clear' && e.hints === 0 ? 1 : 0;
    case 'big': return e.type === 'clear' && e.n >= 8 ? 1 : 0;
    case 'aliens': return e.type === 'found' ? 1 : 0;
    case 'daily': return e.type === 'daily' ? 1 : 0;
  }
}

/** paid/wpaid: the reward was earned (counted once). unclaimed: earned rewards the player hasn't collected yet; they
 *  outlive the day, so a reward earned late at night can still be claimed tomorrow. */
interface Saved { day: number; prog: number[]; paid: boolean; week: number; wprog: number; wpaid: boolean; unclaimed: GoalReward[] }
interface Storage { getItem(k: string): string | null; setItem(k: string, v: string): void }
export const GOALS_KEY = 'crystalien.goals.v1';

export interface GoalView { def: GoalDef; progress: number; done: boolean }
export interface GoalReward { kind: 'daily' | 'weekly'; gift: HintCounts }

export class Goals {
  private s: Saved = { day: -1, prog: [0, 0, 0], paid: false, week: -1, wprog: 0, wpaid: false, unclaimed: [] };
  private maxLevel = 0;

  constructor(private store: Storage | null = typeof localStorage !== 'undefined' ? localStorage : null) {
    try {
      const s = JSON.parse(this.store?.getItem(GOALS_KEY) ?? 'null');
      if (s && Array.isArray(s.prog)) this.s = { ...this.s, ...s, unclaimed: Array.isArray(s.unclaimed) ? s.unclaimed : [] };
    } catch { /* fresh */ }
  }

  /** Call with today's day number and Monday's day number before reading or counting. New day, new goals. */
  roll(day: number, week: number, maxLevel: number) {
    this.maxLevel = maxLevel;
    let changed = false;
    if (day !== this.s.day) { this.s.day = day; this.s.prog = [0, 0, 0]; this.s.paid = false; changed = true; }
    if (week !== this.s.week) { this.s.week = week; this.s.wprog = 0; this.s.wpaid = false; changed = true; }
    if (changed) this.save();
  }

  get today(): GoalView[] {
    return dailyGoals(this.s.day, this.maxLevel).map((def, i) => ({ def, progress: Math.min(def.target, this.s.prog[i] ?? 0), done: (this.s.prog[i] ?? 0) >= def.target }));
  }
  get week(): GoalView {
    const def = weeklyGoal(this.s.week);
    return { def, progress: Math.min(def.target, this.s.wprog), done: this.s.wprog >= def.target };
  }
  get dailyDone() { return this.today.filter((g) => g.done).length; }

  /** Rewards earned and waiting in Goals for the player to claim. */
  get unclaimed(): GoalReward[] { return this.s.unclaimed.slice(); }
  /** Whether a reward of this kind sits unclaimed. */
  waiting(kind: GoalReward['kind']) { return this.s.unclaimed.some((r) => r.kind === kind); }

  /** Collects every waiting reward and returns them (the caller grants them). */
  claim(): GoalReward[] {
    const out = this.s.unclaimed;
    this.s.unclaimed = [];
    if (out.length) this.save();
    return out;
  }

  /** Counts an event. Returns the rewards it just earned (each earned once); they wait in Goals until claimed. */
  record(e: GoalEvent): GoalReward[] {
    const out: GoalReward[] = [];
    const goals = dailyGoals(this.s.day, this.maxLevel);
    goals.forEach((g, i) => { this.s.prog[i] = (this.s.prog[i] ?? 0) + counts(g, e); });
    this.s.wprog += counts(weeklyGoal(this.s.week), e);
    if (!this.s.paid && goals.every((g, i) => this.s.prog[i] >= g.target)) { this.s.paid = true; out.push({ kind: 'daily', gift: DAILY_REWARD }); }
    if (!this.s.wpaid && this.s.wprog >= weeklyGoal(this.s.week).target) { this.s.wpaid = true; out.push({ kind: 'weekly', gift: WEEKLY_REWARD }); }
    this.s.unclaimed.push(...out);
    this.save();
    return out;
  }

  private save() { try { this.store?.setItem(GOALS_KEY, JSON.stringify(this.s)); } catch { /* private mode */ } }
}
