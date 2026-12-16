// The Daily Puzzle: one board per calendar day, the same for every player, with no server.
//
// Today's board comes from a pre-built, validated pool (catalog/daily.json, made by `npm run daily`), picked by the
// player's local date like Wordle: day 0 is DAILY_EPOCH, and each weekday has a slot with its own size and grade,
// from a gentle Monday to a hard Sunday. A slot walks through its bucket one board per week, so the pool lasts a
// year before it repeats. Pure and deterministic, so it is unit tested.

import type { Level } from './boards';
import type { Grade, PuzzleRecord } from './catalog';
import { parseColorArt } from './rules';
import daily from './catalog/daily.json';

/** Daily #1 is this local date. */
export const DAILY_EPOCH = { y: 2026, m: 12, d: 6 };
const MS_DAY = 86400000;
const EPOCH_UTC = Date.UTC(DAILY_EPOCH.y, DAILY_EPOCH.m - 1, DAILY_EPOCH.d);

export interface DailySlot { n: number; grade: Grade; label: string }
/** Indexed by weekday, Sunday = 0 (Date.getDay). */
export const DAILY_SLOTS: readonly DailySlot[] = [
  { n: 9, grade: 4, label: 'Hard' }, // Sunday challenge
  { n: 7, grade: 2, label: 'Easy' },
  { n: 7, grade: 3, label: 'Medium' },
  { n: 8, grade: 2, label: 'Easy' },
  { n: 8, grade: 3, label: 'Medium' },
  { n: 9, grade: 2, label: 'Easy' },
  { n: 9, grade: 3, label: 'Medium' },
];
export const slotKey = (s: { n: number; grade: number }) => `${s.n}g${s.grade}`;

/** Days since DAILY_EPOCH for a local date (whole days, safe across daylight-saving changes). */
export function dayNumber(date: Date): number {
  return Math.round((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - EPOCH_UTC) / MS_DAY);
}

/** The local calendar date of a day number, as y/m/d (m 1-based). */
export function dayDate(day: number): { y: number; m: number; d: number; weekday: number } {
  const t = new Date(EPOCH_UTC + day * MS_DAY);
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate(), weekday: t.getUTCDay() };
}

/** The day number of a y/m/d date. */
export const dayOf = (y: number, m: number, d: number) => Math.round((Date.UTC(y, m - 1, d) - EPOCH_UTC) / MS_DAY);

export const DAILY_POOL = (daily as { puzzles: PuzzleRecord[] }).puzzles;

/** The pool split into buckets by size and grade, in file order. */
export function buckets(pool: readonly PuzzleRecord[]): Map<string, PuzzleRecord[]> {
  const out = new Map<string, PuzzleRecord[]>();
  for (const r of pool) { const k = slotKey(r); if (!out.has(k)) out.set(k, []); out.get(k)!.push(r); }
  return out;
}
const BUCKETS = buckets(DAILY_POOL);

const mod = (a: number, b: number) => ((a % b) + b) % b;

/** The record for a day number: the weekday's slot, then that bucket's board for this week. */
export function dailyRecord(day: number, by: Map<string, PuzzleRecord[]> = BUCKETS): PuzzleRecord {
  const weekday = dayDate(day).weekday;
  const slot = DAILY_SLOTS[weekday];
  const key = slotKey(slot);
  // Slots that share a bucket take turns, so two weekdays never get the same board.
  const sharing = DAILY_SLOTS.map((s, i) => [slotKey(s), i] as const).filter(([k]) => k === key).map(([, i]) => i);
  const bucket = by.get(key);
  if (!bucket?.length) throw new Error(`daily pool has no ${key} boards`);
  const week = Math.floor(day / 7);
  return bucket[mod(week * sharing.length + sharing.indexOf(weekday), bucket.length)];
}

export interface DailyLevel extends Level {
  boss: false;
  daily: { day: number; label: string; twist: Twist };
}

/**
 * Challenge Dailies (Chris, 2026-12-13): every Wednesday the Daily has a twist, taking turns week by week:
 * "No wrong marks" (an X on an alien costs a miss) and "Crosses first" (cross out every empty crystal; the aliens pop out at the end).
 */
export type Twist = 'none' | 'clean' | 'crosses';
export const TWIST_NAMES: Record<Twist, string> = { none: '', clean: 'No wrong marks', crosses: 'Crosses first' };
export const TWIST_TIPS: Record<Twist, string> = {
  none: '',
  clean: 'Challenge: No wrong marks. An X on a crystal that hides an alien costs a miss.',
  crosses: 'Challenge: Crosses first. Cross out every empty crystal and the aliens come out on their own. An X on an alien costs a miss.',
};
export function dailyTwist(day: number): Twist {
  if (dayDate(day).weekday !== 3) return 'none';
  return Math.floor(day / 7) % 2 ? 'crosses' : 'clean';
}

const WEEKDAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTH = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const weekdayName = (day: number) => WEEKDAY[dayDate(day).weekday];
export const shortDate = (day: number) => { const t = dayDate(day); return `${MONTH[t.m - 1]} ${t.d}`; };
export const monthName = (m: number) => ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][m - 1];

const DAILY_TIPS: Record<number, string> = {
  2: 'Daily puzzle. Same board for everyone today. No guessing needed.',
  3: 'Daily puzzle. Look for two colors squeezed into the same two lines.',
  4: 'Sunday challenge. If an alien here would empty a group, it isn\'t here.',
};

/** Today's board as a playable level. Puzzle number is day + 1 (Daily #1 on the epoch date). */
export function dailyLevel(day: number): DailyLevel {
  const r = dailyRecord(day);
  const slot = DAILY_SLOTS[dayDate(day).weekday];
  const twist = dailyTwist(day);
  return {
    id: `daily-${day}-${r.id}`, number: day + 1, name: `Daily #${day + 1}`, n: r.n, goal: `Daily, grade ${r.grade}`,
    lesson: [{ text: twist !== 'none' ? TWIST_TIPS[twist] : DAILY_TIPS[r.grade] ?? DAILY_TIPS[2] }],
    colors: parseColorArt(r.art), creatures: [...r.solution], seed: r.seed ?? 0, grade: r.grade, walkthrough: [],
    boss: false, daily: { day, label: twist !== 'none' ? TWIST_NAMES[twist] : slot.label, twist },
  };
}
