// Daily Puzzle progress, saved on the device: which days were solved, the result of each, the daily streak (days in
// a row with the Daily solved), and the gift for each solve. No DOM here, so it is unit tested.
//
// Clock guard (there is no server, so this is "reasonable", not airtight): the store remembers the latest day it has
// ever seen. A device date more than one day earlier than that (one day is allowed for flying west) is treated as
// a moved clock: the Daily can still be played, but it records nothing and gives no gift. Moving the clock forward
// to farm gifts only borrows them: once the date is set back, nothing counts until real time catches up. Each day
// can be solved for a gift once.

import type { HintCounts } from './wallet';

const KEY = 'crystalien.daily.v1';
/** Days of results kept (the calendar shows a few months back). */
const KEEP_DAYS = 400;

export interface DailyResult {
  /** Solve time of the winning attempt, ms. */
  ms: number;
  misses: number;
  /** Hints and Reveals used in the winning attempt. */
  hints: number;
  reveals: number;
  /** 1 + the attempts that ran out of misses or were restarted after a miss. */
  tries: number;
  /** The winning attempt in order: f = alien found, x = miss, h = Hint, r = Reveal. */
  tl: string;
  /** Daily streak this solve made. */
  streak: number;
  gift: HintCounts;
}

interface Saved { maxDay: number; best: number; tries: Record<number, number>; days: Record<number, DailyResult> }

interface Storage { getItem(k: string): string | null; setItem(k: string, v: string): void }

/** The gift for solving the Daily on day `streak` of a streak: a Hint every day, more on every 7th and 30th day. */
export function giftFor(streak: number): HintCounts {
  if (streak > 0 && streak % 30 === 0) return { eliminate: 3, alien: 3 };
  if (streak > 0 && streak % 7 === 0) return { eliminate: 2, alien: 1 };
  return { eliminate: 1, alien: 0 };
}

/** The next streak day (after `streak`) with a bigger gift than a single Hint. */
export function nextBigGift(streak: number): number {
  let d = streak + 1;
  while (d % 7 !== 0 && d % 30 !== 0) d++;
  return d;
}

export class DailyProgress {
  private s: Saved = { maxDay: -Infinity, best: 0, tries: {}, days: {} };

  constructor(private store: Storage | null = typeof localStorage !== 'undefined' ? localStorage : null) {
    try {
      const s = JSON.parse(this.store?.getItem(KEY) ?? 'null');
      if (s && typeof s.days === 'object' && Number.isFinite(s.maxDay)) this.s = { maxDay: s.maxDay, best: s.best | 0, tries: s.tries ?? {}, days: s.days };
    } catch { /* corrupt or blocked storage: start fresh */ }
  }

  /**
   * Call with the device's day number whenever the app opens or comes back. Returns false when the clock looks
   * moved back (today can be played but won't count). Otherwise remembers the day as seen.
   */
  check(day: number): boolean {
    if (day < this.s.maxDay - 1) return false;
    if (day > this.s.maxDay) { this.s.maxDay = day; this.save(); }
    return true;
  }

  /** The day can still earn a result: not solved yet and the clock is not moved back. */
  canRecord(day: number) { return !this.result(day) && day >= this.s.maxDay - 1; }

  result(day: number): DailyResult | null { return this.s.days[day] ?? null; }
  solved(day: number) { return !!this.s.days[day]; }

  /** A failed or abandoned attempt (out of misses, or Restart after a miss) on a day not solved yet. */
  addTry(day: number) {
    if (!this.canRecord(day)) return;
    this.s.tries[day] = (this.s.tries[day] ?? 0) + 1;
    this.save();
  }

  /** Daily streak as of `today`: days in a row solved, ending today, or yesterday if today isn't solved yet. */
  streak(today: number): number {
    return this.runEnding(this.solved(today) ? today : today - 1);
  }

  /** Days in a row solved, ending exactly on day d. */
  private runEnding(d: number): number {
    let n = 0;
    while (this.solved(d)) { n++; d--; }
    return n;
  }

  get best() { return this.s.best; }

  /**
   * Today's Daily was solved. Records it, extends the streak and returns the result with its gift (for the wallet),
   * or null if the day can't be recorded (already solved, or the clock is moved back).
   */
  solve(day: number, r: Omit<DailyResult, 'streak' | 'gift' | 'tries'>): DailyResult | null {
    if (!this.canRecord(day)) return null;
    const streak = this.runEnding(day - 1) + 1;
    const res: DailyResult = { ...r, tries: 1 + (this.s.tries[day] ?? 0), streak, gift: giftFor(streak) };
    this.s.days[day] = res;
    delete this.s.tries[day];
    this.s.best = Math.max(this.s.best, streak);
    this.s.maxDay = Math.max(this.s.maxDay, day);
    for (const k of Object.keys(this.s.days)) if (Number(k) < day - KEEP_DAYS) delete this.s.days[Number(k)];
    for (const k of Object.keys(this.s.tries)) if (Number(k) < day) delete this.s.tries[Number(k)];
    this.save();
    return res;
  }

  private save() {
    try { this.store?.setItem(KEY, JSON.stringify(this.s)); } catch { /* private mode */ }
  }
}
