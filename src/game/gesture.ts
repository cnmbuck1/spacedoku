// Tap, double-tap and drag on the board, as one small state machine with no DOM so it can be tested with a fake clock.
//
//  Single tap     toggles the tile's white X. It is held for DOUBLE_TAP_MS so that a second tap on the same tile
//                 can turn the pair into one double-tap with no X flashing on and off in between. Pressing another
//                 tile, starting a drag, a cancelled touch, or the window running out commits it at once.
//  Double-tap     two taps on the same tile, the second starting within DOUBLE_TAP_MS of the first lifting.
//                 If the tile was unmarked when the first tap began, it is revealed. If it had an X, the X is
//                 cleared once and no miss is spent. Opened tiles ignore it.
//  Swipe          leaving the pressed tile turns the press into a swipe. Started on the player's own X it erases X's,
//                 otherwise it marks; the action is fixed until the finger lifts, so crossing a mix of open and
//                 marked tiles does the same thing throughout. Never reveals; the whole swipe is one undo step.
//                 A swipe clears any pending double-tap, and the next tap after it always starts fresh.

import type { MarkStroke, PuzzleState, RevealResult } from './state';

/** Longest gap between the first tap lifting and the second touching down. iOS's own double-tap is about 300 ms. */
export const DOUBLE_TAP_MS = 280;
/**
 * On twist boards (No wrong marks, Crosses first) a single tap on an alien costs a miss, so a double-tap that comes a
 * little slow must not fall apart into a tap. The window is wider there (Chris, 2026-12-16).
 */
export const TWIST_DOUBLE_TAP_MS = 420;
/** The crystals the level 1 guide says to double-tap: a first-timer's slow pair still counts (Chris, 2026-12-26). */
export const GUARDED_DOUBLE_TAP_MS = 600;

export interface GestureEvents {
  /** A tile's white X changed. */
  mark(cell: number, on: boolean): void;
  /** A swipe finished (its changes are now one undo step). */
  strokeEnd?(): void;
  /** A double-tap opened a tile. */
  reveal(cell: number, result: RevealResult): void;
  /** An X was refused (an alien is under it, in the clean and crosses twists): it cost a miss. */
  refused?(cell: number): void;
  /** A double-tap on a marked tile cleared its X (no miss). */
  doubleClear(cell: number): void;
  /** One tap on a guarded crystal (the guide's aliens), with no second tap in time: no X, just a word on how. */
  tapTwice?(cell: number): void;
  /** One tap on a board with X marks switched off (No crosses sample). */
  marksOff?(cell: number): void;
  /** A tap is waiting to see whether a second tap follows (for a light press highlight; -1 when none). */
  pending(cell: number): void;
  schedule(fn: () => void, ms: number): unknown;
  cancel(handle: unknown): void;
  now(): number;
}

interface Pending { cell: number; markedAtStart: boolean; upAt: number; timer: unknown }
interface Press { cell: number; second: boolean; moved: boolean; stroke: MarkStroke | null; startMarked: boolean }

export class BoardGestures {
  private pending: Pending | null = null;
  private press: Press | null = null;

  constructor(private state: () => PuzzleState, private ev: GestureEvents) {}

  /** The double-tap window for a tile on the board in play. Longer on a guarded tile, and on the rest of its board. */
  private window(cell: number) {
    const st = this.state();
    if (st.guarded.has(cell)) return GUARDED_DOUBLE_TAP_MS;
    return !st.slowTaps && !st.guarded.size ? DOUBLE_TAP_MS : TWIST_DOUBLE_TAP_MS;
  }

  get hasPending() { return this.pending !== null; }
  /** A drag is under way (its marks arrive one by one, then strokeEnd). */
  get dragging() { return !!this.press?.moved; }
  get pendingCell() { return this.pending?.cell ?? -1; }

  /** Finger down on `cell` (-1 off the board). */
  down(cell: number) {
    if (this.press) this.cancel();
    const second = !!this.pending && this.pending.cell === cell && cell >= 0 && this.ev.now() - this.pending.upAt <= this.window(cell);
    if (this.pending && !second) this.commitPending();
    // The second tap has landed: stop the window's timer, or a second tap held a little long would let it fire mid-press
    // and split the double-tap into two taps (on a twist board, an X on an alien and a miss). Chris, 2026-12-16.
    if (second && this.pending) { this.ev.cancel(this.pending.timer); this.pending.timer = null; }
    // What the start tile shows now decides the swipe. A tap still waiting on this same tile hasn't changed it yet,
    // so its X is as the player saw it before that tap.
    const st = this.state();
    const startMarked = cell >= 0 && st.marks[cell] && !st.locked.has(cell);
    this.press = { cell, second, moved: false, stroke: null, startMarked };
  }

  /** The finger crossed into `cell` (call for each tile on the path, in order). */
  enter(cell: number) {
    const p = this.press;
    if (!p || cell === p.cell) return;
    if (!p.moved) {
      p.moved = true;
      // A drag clears any pending double-tap: the earlier tap counts as a plain tap.
      if (this.pending) this.commitPending();
      const st = this.state();
      // A same-tile tap still waiting was just committed above; put that tile back so the swipe owns it.
      if (p.cell >= 0 && st.marks[p.cell] !== p.startMarked && st.isMarkable(p.cell) && !st.locked.has(p.cell)) st.undoLastIf(p.cell);
      const startBefore = p.cell >= 0 && st.marks[p.cell];
      p.stroke = st.beginStroke(p.cell, p.startMarked);
      if (p.cell >= 0 && startBefore !== st.marks[p.cell]) this.ev.mark(p.cell, st.marks[p.cell]);
      else if (p.cell >= 0) this.checkRefused(p.cell);
    }
    if (cell >= 0) {
      const before = this.state().marks[cell];
      p.stroke!.enter(cell);
      if (before !== this.state().marks[cell]) this.ev.mark(cell, this.state().marks[cell]);
      else this.checkRefused(cell);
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
    const timer = this.ev.schedule(() => this.commitPending(), this.window(p.cell));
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
    if (st.guarded.has(p.cell)) { if (!st.isRevealed(p.cell) && !st.over) this.ev.tapTwice?.(p.cell); return; }
    if (st.twist === 'nocross') { if (!st.over) this.ev.marksOff?.(p.cell); return; }
    if (st.toggleMark(p.cell)) this.ev.mark(p.cell, st.marks[p.cell]);
    else this.checkRefused(p.cell);
  }

  private checkRefused(cell: number) {
    const st = this.state();
    if (st.lastRefused !== cell) return;
    st.lastRefused = -1;
    this.ev.refused?.(cell);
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
