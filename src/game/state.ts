// Spacedoku puzzle state: marks, reveals, the two counters, the undo stack and the playtest record for one attempt.
// The renderer reads this; the gesture layer calls into it. It has no DOM or canvas code, so it is unit tested.

import { CELLS, N } from '../puzzle/rules';
import type { Board } from '../puzzle/boards';

export type RevealResult = 'found' | 'empty' | 'ignored';

/** Misses allowed per attempt; the last one ends the attempt. */
export const MAX_MISSES = 3;

/** One undoable marking action: a tap or a whole drag. `to` is what each cell became. */
interface MarkAction { cells: number[]; to: boolean[] }

export interface MissRecord {
  board: string;
  cell: number;
  /** Time since the attempt started, ms. */
  at: number;
  /** Time between the two taps of the double-tap, ms. Very short gaps suggest a deliberate double-tap. */
  gap: number;
  /** Creatures found before the miss. */
  found: number;
}

export class PuzzleState {
  /** White deduction marks. */
  readonly marks = new Array<boolean>(CELLS).fill(false);
  readonly found = new Set<number>();
  /** Tiles revealed with no creature (shown as red Xs until the attempt ends). */
  readonly misses = new Set<number>();
  readonly missLog: MissRecord[] = [];
  startedAt: number;
  finishedAt: number | null = null;
  private undoStack: MarkAction[] = [];
  private readonly solution: Set<number>;

  constructor(readonly board: Board, private now: () => number = () => performance.now()) {
    this.solution = new Set(board.creatures);
    this.startedAt = now();
  }

  get foundCount() { return this.found.size; }
  get missCount() { return this.misses.size; }
  get complete() { return this.found.size === N; }
  get failed() { return this.misses.size >= MAX_MISSES; }
  /** The attempt is over (all found or out of misses): the board no longer takes input. */
  get over() { return this.complete || this.failed; }
  get canUndo() { return this.undoStack.length > 0 && !this.over; }

  isRevealed(cell: number) { return this.found.has(cell) || this.misses.has(cell); }
  /** A tile marking can change: not opened by a reveal, and the attempt is still running. */
  isMarkable(cell: number) { return cell >= 0 && !this.isRevealed(cell) && !this.over; }

  // ---- marking ----

  /** Starts a marking gesture on `cell` (or off the board with -1). */
  beginStroke(cell: number): MarkStroke { return new MarkStroke(this, cell); }

  /** Toggles one tile's X as its own undo step (a committed single tap). Returns true if it changed. */
  toggleMark(cell: number): boolean {
    if (!this.isMarkable(cell)) return false;
    this.marks[cell] = !this.marks[cell];
    this.commit({ cells: [cell], to: [this.marks[cell]] });
    return true;
  }

  /** Records a finished gesture. Internal: called by MarkStroke. */
  commit(action: MarkAction) { if (action.cells.length) this.undoStack.push(action); }

  setMark(cell: number, on: boolean) { this.marks[cell] = on; }

  /** Undoes the last tap or drag. Never touches reveals, found creatures or misses. */
  undo(): number[] {
    if (this.over) return [];
    const a = this.undoStack.pop();
    if (!a) return [];
    const changed: number[] = [];
    a.cells.forEach((cell, i) => {
      if (this.marks[cell] === a.to[i] && this.isMarkable(cell)) { this.marks[cell] = !a.to[i]; changed.push(cell); }
    });
    return changed;
  }

  // ---- revealing ----

  /**
   * Opens an unmarked, unopened tile. Marked or already opened tiles, and any tap after the attempt ended, are
   * ignored and leave both counters unchanged.
   */
  reveal(cell: number, gap = 0): RevealResult {
    if (cell < 0 || this.marks[cell] || this.isRevealed(cell) || this.over) return 'ignored';
    if (this.solution.has(cell)) {
      this.found.add(cell);
      if (this.complete) this.finishedAt = this.now();
      return 'found';
    }
    this.misses.add(cell);
    const t = this.now();
    this.missLog.push({ board: this.board.id, cell, at: Math.round(t - this.startedAt), gap: Math.round(gap), found: this.found.size });
    if (this.failed) this.finishedAt = t;
    return 'empty';
  }

  /** A fresh attempt: no marks, nothing revealed, both counters at zero. The playtest miss log is kept. */
  restart() {
    this.marks.fill(false);
    this.found.clear();
    this.misses.clear();
    this.undoStack = [];
    this.startedAt = this.now();
    this.finishedAt = null;
  }
}

/**
 * One finger's drag. The starting tile and every newly crossed unmarked tile get an X once; a drag never removes
 * an X. The whole drag is one undo step.
 */
export class MarkStroke {
  private visited = new Set<number>();
  private cells: number[] = [];
  private to: boolean[] = [];
  private ended = false;

  constructor(private state: PuzzleState, startCell: number) {
    if (startCell >= 0) this.enter(startCell);
  }

  /** The finger crossed `cell` (call for every tile on the path, in order). */
  enter(cell: number) {
    if (this.ended || cell < 0 || this.visited.has(cell)) return;
    this.visited.add(cell);
    if (this.state.isMarkable(cell) && !this.state.marks[cell]) {
      this.state.setMark(cell, true);
      this.cells.push(cell); this.to.push(true);
    }
  }

  /** Lifts (or loses) the finger. Returns the cells the drag marked. */
  end(): number[] {
    if (this.ended) return [];
    this.ended = true;
    this.state.commit({ cells: this.cells, to: this.to });
    return this.cells.slice();
  }
}
