// Board pointer input. One finger at a time. Turns pointer events into BoardGestures calls; every pointer sample,
// including the coalesced samples iOS batches during fast swipes, is joined to the previous one with a grid walk,
// so a drag marks every tile under its path.

import type { BoardGestures } from '../game/gesture';
import { cellAtPoint, cellsOnSegment, type GridGeom } from './path';

export class BoardInput {
  private pointerId = -1;
  private last = { x: 0, y: 0 };

  constructor(private canvas: HTMLCanvasElement, private gestures: BoardGestures, private geom: () => GridGeom, private enabled: () => boolean) {
    canvas.addEventListener('pointerdown', this.down);
    canvas.addEventListener('pointermove', this.move);
    canvas.addEventListener('pointerup', this.up);
    canvas.addEventListener('pointercancel', this.cancel);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    // Stop iOS treating a double-tap on the board as a zoom.
    canvas.addEventListener('dblclick', (e) => e.preventDefault());
  }

  private pos(e: { clientX: number; clientY: number }) {
    const r = this.canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  private down = (e: PointerEvent) => {
    if (this.pointerId !== -1 || !this.enabled()) return;
    e.preventDefault();
    const p = this.pos(e);
    this.pointerId = e.pointerId;
    this.last = p;
    try { this.canvas.setPointerCapture(e.pointerId); } catch { /* synthetic events */ }
    this.gestures.down(cellAtPoint(this.geom(), p.x, p.y));
  };

  private move = (e: PointerEvent) => {
    if (e.pointerId !== this.pointerId) return;
    const samples = typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : [];
    for (const s of samples.length ? samples : [e]) this.trace(this.pos(s));
  };

  private trace(p: { x: number; y: number }) {
    const cells = cellsOnSegment(this.geom(), this.last.x, this.last.y, p.x, p.y);
    this.last = p;
    for (const cell of cells) this.gestures.enter(cell);
  }

  private up = (e: PointerEvent) => {
    if (e.pointerId !== this.pointerId) return;
    const p = this.pos(e);
    this.trace(p);
    this.pointerId = -1;
    this.gestures.up(cellAtPoint(this.geom(), p.x, p.y));
  };

  private cancel = (e: PointerEvent) => {
    if (e.pointerId !== this.pointerId) return;
    this.pointerId = -1;
    this.gestures.cancel();
  };
}
