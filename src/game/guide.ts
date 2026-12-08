// Level 1 first-time walkthrough (Chris, 2026-12-08). Pure: which guide stage to show, worked out from the board, so
// it is unit tested. The app draws the highlights and runs the timers.
//
//   red        the single Red crystal pulses: "double-tap it to find the alien"
//   rules      a short show of what finding Red rules out: its row, then its column, then the squares touching it
//   row        a ghost swipe crosses the row, then the player swipes it
//   col        one line: swipe down the column
//   touch      the squares touching the alien, diagonals called out
//   green      "only one green crystal is still open": the player looks; it pulses only if they pause
//   greenClear found Green: the other green squares (and its row, column and neighbours) can go too
//   free       hand-over: "find another color with just one open crystal", with a free nudge if they get stuck
//
// Stages only move forward. Each passes when its goal is met; finding Green early jumps to greenClear, and a third
// alien jumps to the hand-over.

import { colOf, neighbours8, rowOf } from '../puzzle/rules';
import type { PuzzleState } from './state';

export const GUIDE_LEVEL_ID = 'first-light';

export type GuideStage = 'red' | 'rules' | 'row' | 'col' | 'touch' | 'green' | 'greenClear' | 'free';
export const STAGES: GuideStage[] = ['red', 'rules', 'row', 'col', 'touch', 'green', 'greenClear', 'free'];

/** The two aliens the guide walks through (cells on the First Light 6×6). */
export const RED_ALIEN = 2; // row 1, column 3
export const GREEN_ALIEN = 10; // row 2, column 5

/** How long the "what Red rules out" show lasts: row, column, touching squares, then the swipe lesson. */
export const RULES_BEAT_MS = 1100;
export const RULES_MS = RULES_BEAT_MS * 3 + 400;
/** No touches for this long while looking for Green: pulse it. */
export const GREEN_PAUSE_MS = 7000;
/** No touches for this long after the hand-over: offer the free nudge. */
export const FREE_NUDGE_MS = 15000;

export const GUIDE_TEXT: Record<GuideStage, string> = {
  red: 'Red has only one crystal. Double-tap it to find the alien.',
  rules: 'Found! This alien rules out its row, its column and every square touching it.',
  row: 'No other alien can share this row. Swipe across it to cross it out.',
  col: 'Same for its column. Swipe down to cross it out.',
  touch: 'Aliens never touch, not even corner to corner. Cross out the squares touching it.',
  green: 'Only one green crystal is still open. Can you find it?',
  greenClear: 'Nice! No other green can hide an alien now. Cross out green, its row, column and touching squares.',
  free: 'Find another color with just one open crystal.',
};

const handled = (st: PuzzleState, c: number) => st.marks[c] || st.isRevealed(c);

/** Cells in a's row, other than a. */
export function rowCells(a: number, n: number): number[] {
  return Array.from({ length: n }, (_, k) => rowOf(a, n) * n + k).filter((c) => c !== a);
}
export function colCells(a: number, n: number): number[] {
  return Array.from({ length: n }, (_, k) => k * n + colOf(a, n)).filter((c) => c !== a);
}
/** Every cell a found alien rules out: its row, column, color and the squares touching it. */
export function ruledOut(st: PuzzleState, a: number): number[] {
  const { n } = st;
  const colors = st.board.colors;
  const out = new Set([...rowCells(a, n), ...colCells(a, n), ...neighbours8(a, n)]);
  colors.forEach((col, c) => { if (col === colors[a] && c !== a) out.add(c); });
  return [...out].sort((x, y) => x - y);
}

/** The cells the stage asks the player to cross out (all of them, done or not). */
export function stageCells(stage: GuideStage, st: PuzzleState): number[] {
  const { n } = st;
  switch (stage) {
    case 'row': return rowCells(RED_ALIEN, n);
    case 'col': return colCells(RED_ALIEN, n);
    case 'touch': return neighbours8(RED_ALIEN, n).sort((a, b) => a - b);
    case 'greenClear': return ruledOut(st, GREEN_ALIEN);
    default: return [];
  }
}

/** The stage's cells still open (what the player has left to cross out). */
export function stageTodo(stage: GuideStage, st: PuzzleState): number[] {
  return stageCells(stage, st).filter((c) => !handled(st, c));
}

/** Whether the stage is done. `rules` is timed, so the app passes whether its show has finished. */
function passed(stage: GuideStage, st: PuzzleState, rulesShown: boolean): boolean {
  switch (stage) {
    case 'red': return st.found.has(RED_ALIEN);
    case 'rules': return rulesShown;
    case 'row': case 'col': case 'touch': case 'greenClear': return stageTodo(stage, st).length === 0;
    case 'green': return st.found.has(GREEN_ALIEN);
    case 'free': return false;
  }
}

/** The stage to show, never earlier than `from`. */
export function guideStage(st: PuzzleState, from: GuideStage = 'red', rulesShown = false): GuideStage {
  let i = STAGES.indexOf(from);
  if (st.foundCount >= 3 || (st.found.has(GREEN_ALIEN) && !st.found.has(RED_ALIEN))) return 'free';
  if (st.found.has(GREEN_ALIEN)) i = Math.max(i, STAGES.indexOf('greenClear'));
  while (i < STAGES.length - 1 && passed(STAGES[i], st, rulesShown)) i++;
  return STAGES[i];
}

/** Saved once the guide is finished or skipped; replays then open on the regular board. */
export const GUIDE_KEY = 'crystalien.guide.v1';
