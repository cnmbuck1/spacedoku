// Level 1 first-time walkthrough (Chris, 2026-12-08). Pure: which guide stage to show, worked out from the board, so
// it is unit tested. The app draws the highlights and runs the timers.
//
//   red        the single Red crystal pulses: "double-tap it to find the alien"
//   row        the row's remaining squares are ringed; a ghost swipe shows the move, then the player swipes it
//   col        the column's remaining squares are ringed: swipe down it
//   touch      the still-open neighbours are ringed, diagonals included
//   green      "only one green crystal is still open": the player looks; it pulses only if they pause
//   greenClear found Green: cross out the other greens and the open squares in its row, column or touching it
//   free       hand-over: "find another color with just one open crystal" (gray), a nudge if they pause
//
// Polish (Chris, 2026-12-08): each line names exactly what's ringed, one action at a time, and help is a free
// Show me button while the guide is on (Hint, Reveal and the ad-based Stuck? reminder come back after it).
//
// Stages only move forward. Each passes when its goal is met; finding Green early jumps to greenClear, and a third
// alien jumps to the hand-over.

import { colOf, neighbours8, rowOf } from '../puzzle/rules';
import type { PuzzleState } from './state';

export const GUIDE_LEVEL_ID = 'first-light';

export type GuideStage = 'red' | 'row' | 'col' | 'touch' | 'green' | 'greenClear' | 'free';
export const STAGES: GuideStage[] = ['red', 'row', 'col', 'touch', 'green', 'greenClear', 'free'];

/** The two aliens the guide walks through (cells on the First Light 6×6). */
export const RED_ALIEN = 2; // row 1, column 3
export const GREEN_ALIEN = 10; // row 2, column 5

/** After Red's alien pops out, a beat before the row lights up. */
export const AFTER_FOUND_MS = 900;
/** No touches for this long while looking for Green: pulse it. */
export const GREEN_PAUSE_MS = 7000;
/** No touches for this long after the hand-over: offer the free nudge. */
export const FREE_NUDGE_MS = 15000;
/** No touches for this long on a marking step: the Show me button pulses. */
export const STEP_PAUSE_MS = 10000;

export const GUIDE_TEXT: Record<GuideStage, string> = {
  red: 'Red has only one crystal. Double-tap it to find the alien.',
  row: 'Swipe across the highlighted row to cross it out.',
  col: 'Swipe down the highlighted column to cross it out.',
  touch: 'Cross out the highlighted neighbors. Diagonals count too.',
  green: 'Only one green crystal is still open. Can you find it?',
  greenClear: "Cross out the other green crystals and any open squares in the alien's row, column, or touching it.",
  free: 'Find another color with just one open crystal.',
};

/** What the free Show me button says for each stage, alongside pointing on the board. 'free' uses a real Hint step. */
export const SHOW_ME_TEXT: Record<Exclude<GuideStage, 'free'>, string> = {
  red: 'This is the only red crystal, so its alien must be here. Double-tap it.',
  row: 'Put your finger on one end of the ringed row and slide to the other end.',
  col: 'Put your finger on the top ringed square and slide down the column.',
  touch: 'Tap each ringed square once to cross it out. The corners touch the alien too.',
  green: "Every other green square is crossed out. The glowing one is green's only spot.",
  greenClear: 'Tap or swipe the ringed squares. None of them can hide an alien now.',
};

/** What one tap on a guide alien says, in place of an X that would block the double-tap. */
export const TAP_TWICE = { kicker: 'Almost', text: 'Tap it twice, quickly, to open it.' };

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

/** Whether the stage is done. */
function passed(stage: GuideStage, st: PuzzleState): boolean {
  switch (stage) {
    case 'red': return st.found.has(RED_ALIEN);
    case 'row': case 'col': case 'touch': case 'greenClear': return stageTodo(stage, st).length === 0;
    case 'green': return st.found.has(GREEN_ALIEN);
    case 'free': return false;
  }
}

/** The stage to show, never earlier than `from`. */
export function guideStage(st: PuzzleState, from: GuideStage = 'red'): GuideStage {
  let i = STAGES.indexOf(from);
  if (st.foundCount >= 3 || (st.found.has(GREEN_ALIEN) && !st.found.has(RED_ALIEN))) return 'free';
  if (st.found.has(GREEN_ALIEN)) i = Math.max(i, STAGES.indexOf('greenClear'));
  while (i < STAGES.length - 1 && passed(STAGES[i], st)) i++;
  return STAGES[i];
}

/** Saved once the guide is finished or skipped; replays then open on the regular board. */
export const GUIDE_KEY = 'crystalien.guide.v1';
