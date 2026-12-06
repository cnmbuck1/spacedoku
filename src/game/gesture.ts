// Tap, double-tap and drag on the board, as one small state machine with no DOM so it can be tested with a fake clock.
//
//  Single tap     toggles the tile's white X. It is held for DOUBLE_TAP_MS so that a second tap on the same tile
//                 can turn the pair into one double-tap with no X flashing on and off in between. Pressing another
//                 tile, starting a drag, a cancelled touch, or the window running out commits it at once.
//  Double-tap     two taps on the same tile, the second starting within DOUBLE_TAP_MS of the first lifting.
//                 If the tile was unmarked when the first tap began, it is revealed. If it had an X, the X is
//                 cleared once and no miss is spent. Opened tiles ignore it.
//  Drag           leaving the pressed tile turns the press into a drag: the starting tile and every crossed tile get
//                 an X once; nothing is erased or revealed. A drag clears any pending double-tap, and the next tap
//                 after it always starts fresh.

import type { MarkStroke, PuzzleState, RevealResult } from './state';

/** Longest gap between the first tap lifting and the second touching down. iOS's own double-tap is about 300 ms. */
export const DOUBLE_TAP_MS = 280;

export interface GestureEvents {
  /** A tile's white X changed. */
  mark(cell: number, on: boolean): void;
  /** A drag finished (its marks are now one undo step). */
  strokeEnd?(): void;
  /** A double-tap opened a tile. */
  reveal(cell: number, result: RevealResult): void;
  /** A double-tap on a marked tile cleared its X (no miss). */
  doubleClear(cell: number): void;
  /** A tap is waiting to see whether a second tap follows (for a light press highlight; -1 when none). */
  pending(cell: number): void;
  schedule(fn: () => void, ms: number): unknown;
  cancel(handle: unknown): void;
  now(): number;
}

interface Pending { cell: number; markedAtStart: boolean; upAt: number; timer: unknown }
interface Press { cell: number; second: boolean; moved: boolean; stroke: MarkStroke | null }

export class BoardGestures {
  private pending: Pending | null = null;
  private press: Press | null = null;

  constructor(private state: () => PuzzleState, private ev: GestureEvents) {}

  get hasPending() { return this.pending !== null; }
  /** A drag is under way (its marks arrive one by one, then strokeEnd). */
  get dragging() { return !!this.press?.moved; }
  get pendingCell() { return this.pending?.cell ?? -1; }

  /** Finger down on `cell` (-1 off the board). */
  down(cell: number) {
    if (this.press) this.cancel();
    const second = !!this.pending && this.pending.cell === cell && cell >= 0 && this.ev.now() - this.pending.upAt <= DOUBLE_TAP_MS;
    if (this.pending && !second) this.commitPending();
    this.press = { cell, second, moved: false, stroke: null };
  }

  /** The finger crossed into `cell` (call for each tile on the path, in order). */
  enter(cell: number) {
    const p = this.press;
    if (!p || cell === p.cell) return;
    if (!p.moved) {
      p.moved = true;
      // A drag clears any pending double-tap: the earlier tap counts as a plain tap.
      if (this.pending) this.commitPending();
      const startBefore = p.cell >= 0 && this.state().marks[p.cell];
      p.stroke = this.state().beginStroke(p.cell);
      if (p.cell >= 0 && !startBefore && this.state().marks[p.cell]) this.ev.mark(p.cell, true);
    }
    if (cell >= 0) {
      const before = this.state().marks[cell];
      p.stroke!.enter(cell);
      if (!before && this.state().marks[cell]) this.ev.mark(cell, true);
    }
  }

  /** Finger lifted. `cell` is the tile under it. */
  up(cell: number) {
    const p = this.press;
    this.press = null;
    if (!p) return;
    if (p.moved) { p.stroke!.end(); this.ev.strokeEnd?.(); return; }
    if (p.cell < 0 || cell !== p.cell) return;
    const st = this.state();
    if (p.second && this.pending) {
      const pend = this.pending;
      this.clearPending();
      this.double(pend);
      return;
    }
    if (st.isRevealed(p.cell) || st.over) return; // opened tiles ignore taps; nothing to hold
    const timer = this.ev.schedule(() => this.commitPending(), DOUBLE_TAP_MS);
    this.pending = { cell: p.cell, markedAtStart: st.marks[p.cell], upAt: this.ev.now(), timer };
    this.ev.pending(p.cell);
  }

  /** The system cancelled the touch. A drag keeps its marks; a pending tap commits as a plain tap. */
  cancel() {
    const p = this.press;
    this.press = null;
    if (p?.moved) { p.stroke!.end(); this.ev.strokeEnd?.(); }
    if (this.pending) this.commitPending();
  }

  /** Commit a waiting single tap now (before Undo, Restart and the like). */
  flush() { if (this.pending) this.commitPending(); }

  /** Forget a waiting tap without applying it (Restart, board change). */
  reset() { this.clearPending(); this.press = null; }

  private commitPending() {
    const p = this.pending;
    if (!p) return;
    this.clearPending();
    const st = this.state();
    if (st.toggleMark(p.cell)) this.ev.mark(p.cell, st.marks[p.cell]);
  }

  private clearPending() {
    if (!this.pending) return;
    this.ev.cancel(this.pending.timer);
    this.pending = null;
    this.ev.pending(-1);
  }

  private double(p: Pending) {
    const st = this.state();
    if (st.isRevealed(p.cell) || st.over) return;
    if (p.markedAtStart) {
      if (st.marks[p.cell] && st.toggleMark(p.cell)) this.ev.doubleClear(p.cell);
      return;
    }
    const gap = this.ev.now() - p.upAt;
    this.ev.reveal(p.cell, st.reveal(p.cell, gap));
  }
}
