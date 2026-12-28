// The weekend set (Chris, 2026-12-13): every Saturday and Sunday, three challenge boards. One is a shaped board (a
// cross or a ring), one takes turns between "No crosses" and "Lights out", one is "Crosses first". Clear all three that
// weekend and a one-off visitor alien joins the gallery. No DOM here, so it is unit tested.

import type { Level } from '../puzzle/boards';
import type { PuzzleRecord } from '../puzzle/catalog';
import { dayDate } from '../puzzle/daily';
import { CLASSIC_SHAPES as SHAPES, parseColorArt, shapeOf } from '../puzzle/rules';
import { CHALLENGES, LAMPS, type Challenge, type Twist } from '../puzzle/twists';
import { VISITORS } from './collection';
import weekend from '../puzzle/catalog/weekend.json';

export const WEEKEND_POOL = (weekend as { puzzles: PuzzleRecord[] }).puzzles;

/** The Saturday (day number) of the weekend `day` falls in, or null on a weekday. */
export function weekendOf(day: number): number | null {
  const wd = dayDate(day).weekday;
  return wd === 6 ? day : wd === 0 ? day - 1 : null;
}

/** Days until the next Saturday (1..6) from a weekday. */
export const daysToWeekend = (day: number) => (6 - dayDate(day).weekday + 7) % 7 || 7;

export interface WeekendSlot { title: string; note: string; twist: Twist }
const challengeSlot = (twist: Challenge): WeekendSlot => ({ title: CHALLENGES[twist].name, note: CHALLENGES[twist].note, twist });
/** The weekend's three boards. The middle one takes turns: No crosses one weekend, Lights out the next (Chris, 2026-12-28). */
export function weekendSlots(sat: number): readonly WeekendSlot[] {
  return [
    { title: 'Odd shape', note: 'A cross, ring, diamond, heart or alien face. Same rules, new outline.', twist: 'none' },
    challengeSlot(mod(Math.floor(sat / 7), 2) ? 'dark' : 'nocross'),
    challengeSlot('crosses'),
  ];
}

export interface WeekendLevel extends Level {
  boss: false;
  weekend: { sat: number; slot: number; twist: Twist };
  /** Lights out: where the light starts. */
  lamps?: readonly number[];
}

const mod = (a: number, b: number) => ((a % b) + b) % b;

/**
 * The weekend's three boards. The shaped board takes each outline in turn (cross, ring, diamond, heart, face). The square
 * boards are split in half: one half goes to Crosses first, the other to the middle board, where No crosses gets the
 * 8×8 Medium boards (it is all memory) and Lights out the bigger ones that have a fair starting light.
 */
export function weekendRecords(sat: number, pool: readonly PuzzleRecord[] = WEEKEND_POOL): PuzzleRecord[] {
  const w = Math.floor(sat / 7);
  const shape = (r: PuzzleRecord) => shapeOf(parseColorArt(r.art));
  const square = pool.filter((r) => shape(r) === 'square');
  const outline = SHAPES[mod(w, SHAPES.length)];
  const shapes = pool.filter((r) => shape(r) === outline);
  const half = (k: number) => square.filter((_, i) => i % 2 === k);
  const small = (r: PuzzleRecord) => r.n === 8 && r.grade <= 3;
  const middle = half(0).filter((r) => (mod(w, 2) ? !small(r) && LAMPS.weekend[r.id] : small(r)));
  const crosses = half(1);
  if (!shapes.length || !middle.length || !crosses.length) throw new Error('weekend pool is short');
  return [shapes[mod(Math.floor(w / SHAPES.length), shapes.length)], middle[mod(Math.floor(w / 2), middle.length)], crosses[mod(w, crosses.length)]];
}

export function weekendLevel(sat: number, slot: number): WeekendLevel {
  const r = weekendRecords(sat)[slot];
  const s = weekendSlots(sat)[slot];
  return {
    id: `weekend-${sat}-${slot}-${r.id}`, number: slot + 1, name: s.title, n: r.n, goal: `Weekend, grade ${r.grade}`,
    lesson: [{ text: s.note }], colors: parseColorArt(r.art), creatures: [...r.solution], seed: r.seed ?? 0, grade: r.grade,
    walkthrough: [], boss: false, weekend: { sat, slot, twist: s.twist },
    lamps: s.twist === 'dark' ? LAMPS.weekend[r.id] : undefined,
  };
}

/** This weekend's visitor alien (index into VISITORS). */
export const visitorFor = (sat: number) => mod(Math.floor(sat / 7), VISITORS.length);

interface Storage { getItem(k: string): string | null; setItem(k: string, v: string): void }
export const WEEKEND_KEY = 'crystalien.weekend.v1';

/** Which of this weekend's boards are cleared, and whether its visitor came. Only the latest weekend is kept. */
export class WeekendProgress {
  private sat = -1;
  private done: boolean[] = [false, false, false];
  private got = false;
  constructor(private store: Storage | null = typeof localStorage !== 'undefined' ? localStorage : null) {
    try {
      const s = JSON.parse(this.store?.getItem(WEEKEND_KEY) ?? 'null');
      if (s && typeof s.sat === 'number') { this.sat = s.sat; this.done = [0, 1, 2].map((i) => !!s.done?.[i]); this.got = !!s.got; }
    } catch { /* fresh */ }
  }
  private roll(sat: number) { if (sat !== this.sat) { this.sat = sat; this.done = [false, false, false]; this.got = false; } }
  cleared(sat: number, slot: number) { return this.sat === sat && this.done[slot]; }
  count(sat: number) { return this.sat === sat ? this.done.filter(Boolean).length : 0; }
  visitorCame(sat: number) { return this.sat === sat && this.got; }
  /** Records a clear. Returns true when this clear completes the set (the visitor arrives, once). */
  clear(sat: number, slot: number): boolean {
    this.roll(sat);
    this.done[slot] = true;
    const arrives = !this.got && this.done.every(Boolean);
    if (arrives) this.got = true;
    try { this.store?.setItem(WEEKEND_KEY, JSON.stringify({ sat: this.sat, done: this.done, got: this.got })); } catch { /* private mode */ }
    return arrives;
  }
}
