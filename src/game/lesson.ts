// Inline teaching: which lesson step to show, worked out from what the player has done. Pure, so it is unit tested.

import type { LessonGoal, Level } from '../puzzle/boards';
import { COLORS, colOf, rowOf, touching } from '../puzzle/rules';
import type { PuzzleState } from './state';

/** The player has dealt with a crystal: crossed it out, or opened it. */
const handled = (st: PuzzleState, cell: number) => st.marks[cell] || st.found.has(cell) || st.misses.has(cell);

export function goalMet(goal: LessonGoal, st: PuzzleState, selected: number): boolean {
  const n = st.n;
  const cell = (rc: [number, number]) => (rc[0] - 1) * n + (rc[1] - 1);
  if ('find' in goal) return st.found.has(cell(goal.find));
  if ('found' in goal) return st.foundCount >= goal.found;
  if ('swatch' in goal) return selected >= 0 && COLORS[selected].key === goal.swatch;
  if ('mark' in goal) return goal.mark.every((rc) => handled(st, cell(rc)));
  const a = cell(goal.crossOut);
  if (!st.found.has(a)) return false;
  const color = st.board.colors[a];
  for (let k = 0; k < n * n; k++) {
    if (k === a) continue;
    const linked = rowOf(k, n) === rowOf(a, n) || colOf(k, n) === colOf(a, n) || st.board.colors[k] === color || touching(k, a, n);
    if (linked && !handled(st, k)) return false;
  }
  return true;
}

/**
 * The step to show. Steps only move forward: a step is passed when its goal is met, or when the player has
 * already met a later step's goal (they skipped ahead). `from` is the step currently shown.
 */
export function lessonStep(level: Level, st: PuzzleState, selected: number, from = 0): number {
  const steps = level.lesson;
  let last = from;
  for (let i = from; i < steps.length; i++) {
    const g = steps[i].until;
    if (g && goalMet(g, st, selected)) last = i + 1;
  }
  return Math.min(last, steps.length - 1);
}
