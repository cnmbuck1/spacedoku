// Spacedoku puzzle state: marks, reveals, the undo stack and the playtest record for one board.
// The renderer reads this; input handlers call into it. It has no DOM or canvas code, so it is unit tested.

import { CELLS, N } from '../puzzle/rules';
import type { Board } from '../puzzle/boards';

export type Mode = 'mark' | 'reveal';
export type RevealResult = 'found' | 'empty' | 'blocked';

/** One undoable marking action: a tap or a whole drag. `to` is what each cell became. */
interface MarkAction { cells: number[]; to: boolean[] }

export interface MissRecord {
  board: string;
  cell: number;
  /** Time since the board started, ms. */
  at: number;
  /** Time between arming Reveal and the mistaken tap, ms. Very short gaps suggest an accidental tap. */
  armedFor: number;
  /** Creatures found before the miss. */
  found: number;
}

export class PuzzleState {
  readonly marks = new Array<boolean>(CELLS).fill(false);
  readonly found = new Set<number>();
  /** Tiles the player revealed that had no creature (they stay crossed out). */
  readonly misses = new Set<number>();
  readonly missLog: MissRecord[] = [];
  mode: Mode = 'mark';
  startedAt: number;
  finishedAt: number | null = null;
  private undoStack: MarkAction[] = [];
  private revealArmedAt = 0;
  private readonly solution: Set<number>;

  constructor(readonly board: Board, private now: () => number = () => performance.now()) {
    this.solution = new Set(board.creatures);
    this.startedAt = now();
  }

  get foundCount() { return this.found.size; }
  get complete() { return this.found.size === N; }
  get canUndo() { return this.undoStack.length > 0; }

  isRevealed(cell: number) { return this.found.has(cell) || this.misses.has(cell); }
  /** A tile marking can change: not opened by a reveal. */
  isMarkable(cell: number) { return !this.isRevealed(cell) && !this.complete; }

  // ---- marking ----

  /** Starts a marking gesture on `cell` (or off the board with -1). */
  beginStroke(cell: number): MarkStroke { return new MarkStroke(this, cell); }

  /** Records a finished gesture. Internal: called by MarkStroke. */
  commit(action: MarkAction) { if (action.cells.length) this.undoStack.push(action); }

  setMark(cell: number, on: boolean) { this.marks[cell] = on; }

  /** Undoes the last tap or drag. Cells changed since (by a reveal) are left alone. */
  undo(): number[] {
    const a = this.undoStack.pop();
    if (!a) return [];
    const changed: number[] = [];
    a.cells.forEach((cell, i) => {
      if (this.marks[cell] === a.to[i] && this.isMarkable(cell)) { this.marks[cell] = !a.to[i]; changed.push(cell); }
    });
    return changed;
  }

  // ---- revealing ----

  armReveal() { if (this.complete) return; this.mode = 'reveal'; this.revealArmedAt = this.now(); }
  disarmReveal() { this.mode = 'mark'; }

  /**
   * Opens a tile. A marked or already opened tile is refused ('blocked') and Reveal stays armed.
   * Any real attempt, right or wrong, returns the game to Mark mode.
   */
  reveal(cell: number): RevealResult {
    if (this.mode !== 'reveal' || this.marks[cell] || this.isRevealed(cell) || this.complete) return 'blocked';
    this.mode = 'mark';
    if (this.solution.has(cell)) {
      this.found.add(cell);
      if (this.complete) this.finishedAt = this.now();
      return 'found';
    }
    this.misses.add(cell);
    this.marks[cell] = true;
    const t = this.now();
    this.missLog.push({ board: this.board.id, cell, at: Math.round(t - this.startedAt), armedFor: Math.round(t - this.revealArmedAt), found: this.found.size });
    return 'empty';
  }

  /** Back to the starting board: no marks, nothing revealed. The playtest miss log is kept. */
  restart() {
    this.marks.fill(false);
    this.found.clear();
    this.misses.clear();
    this.undoStack = [];
    this.mode = 'mark';
    this.startedAt = this.now();
    this.finishedAt = null;
  }
}

/**
 * One finger's marking gesture.
 *  - Touching an unmarked tile marks it at once.
 *  - Touching a marked tile and lifting without leaving it removes the X (a tap toggles).
 *  - Dragging marks every newly crossed unmarked tile once and never removes an X.
 *  - The whole gesture is one undo step.
 */
export class MarkStroke {
  private visited = new Set<number>();
  private cells: number[] = [];
  private to: boolean[] = [];
  private pendingErase = -1;
  private moved = false;
  private ended = false;

  constructor(private state: PuzzleState, private readonly startCell: number) {
    if (startCell < 0) return;
    this.visited.add(startCell);
    if (!state.isMarkable(startCell)) return;
    if (state.marks[startCell]) this.pendingErase = startCell;
    else this.mark(startCell);
  }

  /** True when the finger has left the starting tile. */
  get isDrag() { return this.moved; }

  /** The finger crossed `cell` (call for every tile on the path, in order). */
  enter(cell: number) {
    if (this.ended || cell < 0) return;
    if (cell !== this.startCell) { this.moved = true; this.pendingErase = -1; }
    if (this.visited.has(cell)) return;
    this.visited.add(cell);
    if (this.state.isMarkable(cell) && !this.state.marks[cell]) this.mark(cell);
  }

  /** Lifts the finger. Returns the cells whose mark changed during the gesture. */
  end(): number[] {
    if (this.ended) return [];
    this.ended = true;
    if (this.pendingErase >= 0 && !this.moved) {
      this.state.setMark(this.pendingErase, false);
      this.cells.push(this.pendingErase); this.to.push(false);
    }
    this.state.commit({ cells: this.cells, to: this.to });
    return this.cells.slice();
  }

  /** The touch was cancelled by the system: keep the marks it made, never erase. */
  cancel(): number[] { this.pendingErase = -1; return this.end(); }

  /** Cells marked so far in this gesture. */
  get marked() { return this.cells.slice(); }

  private mark(cell: number) {
    this.state.setMark(cell, true);
    this.cells.push(cell); this.to.push(true);
  }
}
