// Board input. One finger at a time.
//  Mark mode:   tap toggles an X; a drag marks every tile it crosses (never erases). Every pointer sample,
//               including the coalesced ones iOS batches during fast swipes, is joined to the previous one
//               with a grid walk, so no crossed tile is skipped.
//  Reveal mode: a tap that starts and ends on the same tile opens it. A drag cancels Reveal without doing
//               anything, so a swipe can never reveal a creature.

import type { MarkStroke, PuzzleState } from '../game/state';
import { cellAtPoint, cellsOnSegment, type GridGeom } from './path';

export interface BoardInputHandlers {
  state(): PuzzleState;
  geom(): GridGeom;
  enabled(): boolean;
  /** A tile's mark changed (for the pop effect and haptics). */
  onMark(cell: number, on: boolean): void;
  onStrokeEnd(changed: number[]): void;
  onRevealTap(cell: number): void;
  onRevealCancel(): void;
}

export class BoardInput {
  private pointerId = -1;
  private stroke: MarkStroke | null = null;
  private last = { x: 0, y: 0 };
  private revealCell = -1;
  private revealMoved = false;

  constructor(private canvas: HTMLCanvasElement, private h: BoardInputHandlers) {
    canvas.addEventListener('pointerdown', this.down);
    canvas.addEventListener('pointermove', this.move);
    canvas.addEventListener('pointerup', this.up);
    canvas.addEventListener('pointercancel', this.cancel);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  private pos(e: { clientX: number; clientY: number }) {
    const r = this.canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  private down = (e: PointerEvent) => {
    if (this.pointerId !== -1 || !this.h.enabled()) return;
    e.preventDefault();
    const p = this.pos(e);
    const cell = cellAtPoint(this.h.geom(), p.x, p.y);
    this.pointerId = e.pointerId;
    this.last = p;
    try { this.canvas.setPointerCapture(e.pointerId); } catch { /* synthetic events */ }
    const st = this.h.state();
    if (st.mode === 'reveal') { this.revealCell = cell; this.revealMoved = false; return; }
    const before = cell >= 0 ? st.marks[cell] : false;
    this.stroke = st.beginStroke(cell);
    if (cell >= 0 && st.marks[cell] !== before) this.h.onMark(cell, true);
  };

  private move = (e: PointerEvent) => {
    if (e.pointerId !== this.pointerId) return;
    const samples = typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : [];
    for (const s of samples.length ? samples : [e]) this.trace(this.pos(s));
  };

  private trace(p: { x: number; y: number }) {
    const geom = this.h.geom();
    const cells = cellsOnSegment(geom, this.last.x, this.last.y, p.x, p.y);
    this.last = p;
    if (this.stroke) {
      const st = this.h.state();
      for (const cell of cells) {
        const before = st.marks[cell];
        this.stroke.enter(cell);
        if (st.marks[cell] !== before) this.h.onMark(cell, true);
      }
    } else if (cells.length) {
      this.revealMoved = true;
    }
  }

  private up = (e: PointerEvent) => {
    if (e.pointerId !== this.pointerId) return;
    const p = this.pos(e);
    this.trace(p);
    if (!this.stroke && cellAtPoint(this.h.geom(), p.x, p.y) !== this.revealCell) this.revealMoved = true;
    this.finish(true);
  };

  private cancel = (e: PointerEvent) => {
    if (e.pointerId !== this.pointerId) return;
    this.finish(false);
  };

  private finish(lifted: boolean) {
    this.pointerId = -1;
    if (this.stroke) {
      const st = this.h.state();
      const s = this.stroke;
      this.stroke = null;
      // A cancelled touch (system gesture) keeps what it marked but never erases.
      const changed = lifted ? s.end() : s.cancel();
      for (const cell of changed) if (!st.marks[cell]) this.h.onMark(cell, false);
      this.h.onStrokeEnd(changed);
      return;
    }
    const cell = this.revealCell;
    this.revealCell = -1;
    if (lifted && !this.revealMoved && cell >= 0) this.h.onRevealTap(cell);
    else this.h.onRevealCancel();
  }
}
