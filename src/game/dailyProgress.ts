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
/** One streak freeze per this many days. */
export const FREEZE_EVERY = 7;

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
    return this.run(this.solved(today) ? today : today - 1).n;
  }

  /**
   * The streak run ending on day d, with its streak freezes (Chris, 2026-12-08): one missed day a week is forgiven.
   * A single unsolved day between two solved ones (or right before today) is bridged when no other freeze in the run
   * is within 7 days. Frozen days don't add to the count. Worked out from the solved days alone, so nothing extra
   * is saved and a moved clock can't buy freezes.
   */
  private run(end: number): { n: number; frozen: number[] } {
    // Back to the start of the region with no two missed days in a row, then forward, using a freeze on each single
    // missed day when the last one was a week or more before (otherwise the streak starts again after it).
    let start = end;
    while (this.solved(start - 1) || (this.solved(start - 2) && start - 1 < end)) start--;
    let n = 0;
    let frozen: number[] = [];
    for (let d = start; d <= end; d++) {
      if (this.solved(d)) { n++; continue; }
      const last = frozen.length ? frozen[frozen.length - 1] : -Infinity;
      if (n > 0 && d - last >= FREEZE_EVERY) frozen.push(d);
      else { n = 0; frozen = []; }
    }
    return { n, frozen: frozen.reverse() };
  }

  /** Days the streak freeze covered in the current streak (shown on the calendar). */
  frozenDays(today: number): number[] {
    return this.run(this.solved(today) ? today : today - 1).frozen;
  }

  /** A freeze is ready for the next missed day: none used in the streak within the last week. */
  freezeReady(today: number): boolean {
    const fz = this.frozenDays(today);
    return !fz.length || today - fz[0] >= FREEZE_EVERY;
  }

  /** The streak ends tonight if today isn't solved: there is a streak, and no freeze to cover today. */
  endsTonight(today: number): boolean {
    if (this.solved(today) || this.streak(today) === 0) return false;
    // Missing today and tomorrow's first day: would today be bridged? Only if no freeze within the last week.
    const fz = this.frozenDays(today);
    return fz.length > 0 && today - fz[0] < FREEZE_EVERY || !this.solved(today - 1);
  }

  get best() { return this.s.best; }

  /**
   * Today's Daily was solved. Records it, extends the streak and returns the result with its gift (for the wallet),
   * or null if the day can't be recorded (already solved, or the clock is moved back).
   */
  solve(day: number, r: Omit<DailyResult, 'streak' | 'gift' | 'tries'>): DailyResult | null {
    if (!this.canRecord(day)) return null;
    const streak = this.run(day - 1).n + 1;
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
