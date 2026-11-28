// Draws the board: BLOQ's frame, the crystal tiles with region grooves, marks, capsules and the short effects.
// Reads PuzzleState; never changes it.

import type { PuzzleState } from '../game/state';
import { N, colOf, rowOf } from '../puzzle/rules';
import type { GridGeom } from '../ui/path';
import { drawAlien, drawCapsule, drawCrystal, drawEmptyRing, drawMark, paintFrame, roundRect, setRenderScale } from './crystal';
import { CRYSTALS, THEME, rgba } from './theme';

export const FOUND_MS = 1700;
const MISS_MS = 520;
const MARK_MS = 130;
const FINISH_MS = 1500;

interface Fx { kind: 'found' | 'miss' | 'mark' | 'unmark'; cell: number; start: number }

const ease = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

export class BoardView {
  private g: CanvasRenderingContext2D;
  private w = 0;
  private h = 0;
  private fx: Fx[] = [];
  private finishStart = -1;
  /** Grid geometry in canvas CSS pixels (for hit testing). */
  geom: GridGeom = { x: 0, y: 0, pitch: 1, n: N };
  private frame = { x: 0, y: 0, size: 0, rim: 0 };

  constructor(readonly canvas: HTMLCanvasElement) {
    this.g = canvas.getContext('2d')!;
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    this.w = rect.width; this.h = rect.height;
    this.canvas.width = Math.round(rect.width * dpr);
    this.canvas.height = Math.round(rect.height * dpr);
    this.g.setTransform(dpr, 0, 0, dpr, 0, 0);
    setRenderScale(dpr);
    const size = Math.floor(Math.min(this.w, this.h));
    const rim = Math.max(6, Math.round(size * 0.022));
    const pad = Math.max(3, Math.round(size * 0.01));
    const pitch = (size - 2 * rim - 2 * pad) / N;
    const x = Math.round((this.w - size) / 2), y = Math.round((this.h - size) / 2);
    this.frame = { x, y, size, rim };
    this.geom = { x: x + rim + pad, y: y + rim + pad, pitch, n: N };
  }

  /** Starts a short effect on a tile. */
  play(kind: Fx['kind'], cell: number, now = performance.now()) {
    this.fx = this.fx.filter((f) => !(f.cell === cell && (f.kind === 'mark' || f.kind === 'unmark')));
    this.fx.push({ kind, cell, start: now });
  }
  playFinish(now = performance.now()) { this.finishStart = now; }
  resetFx() { this.fx = []; this.finishStart = -1; }

  /** True while something is moving (the caller keeps drawing frames). */
  busy(now: number, state: PuzzleState) {
    return state.mode === 'reveal' || this.fx.length > 0 || (this.finishStart >= 0 && now - this.finishStart < FINISH_MS + 200);
  }

  draw(state: PuzzleState, now: number) {
    const g = this.g;
    g.clearRect(0, 0, this.w, this.h);
    this.fx = this.fx.filter((f) => now - f.start < (f.kind === 'found' ? FOUND_MS : f.kind === 'miss' ? MISS_MS : MARK_MS));
    const fxOf = (cell: number) => this.fx.find((f) => f.cell === cell);
    const { x: fx0, y: fy0, size, rim } = this.frame;
    const armed = state.mode === 'reveal' ? 0.6 + 0.4 * Math.sin(now * 0.008) : 0;
    paintFrame(g, fx0, fy0, size, size, size * 0.045, rim, armed);

    const { x: gx, y: gy, pitch: p } = this.geom;
    const colors = state.board.colors;
    const inset = Math.max(1, p * 0.04);
    const ts = p - inset * 2;

    // 1) Region floor: each color's cells joined by a dark tint of the color, so a region reads as one piece.
    for (let cell = 0; cell < N * N; cell++) {
      const r = rowOf(cell), c = colOf(cell);
      g.fillStyle = CRYSTALS[colors[cell]].lo;
      g.fillRect(gx + c * p, gy + r * p, p, p);
    }
    // 2) Tiles.
    const finishT = this.finishStart >= 0 ? now - this.finishStart : -1;
    for (let cell = 0; cell < N * N; cell++) {
      const r = rowOf(cell), c = colOf(cell);
      let x = gx + c * p + inset;
      const y = gy + r * p + inset;
      const f = fxOf(cell);
      if (f?.kind === 'miss') {
        const t = (now - f.start) / MISS_MS;
        x += Math.sin(t * Math.PI * 6) * (1 - t) * p * 0.08;
      }
      const marked = state.marks[cell];
      drawCrystal(g, colors[cell], x, y, ts, marked && !state.found.has(cell));
      if (finishT >= 0) {
        // Finish: a wave of light crosses the board from the top left.
        const delay = ((r + c) / 16) * (FINISH_MS * 0.55);
        const k = clamp01((finishT - delay) / (FINISH_MS * 0.4));
        const glow = Math.sin(k * Math.PI);
        if (glow > 0) {
          g.fillStyle = rgba(CRYSTALS[colors[cell]].hi, 0.55 * glow);
          roundRect(g, x, y, ts, ts, ts * 0.1); g.fill();
        }
      }
    }
    // 3) Region grooves: a dark line wherever two colors meet, plus the outer edge.
    g.save();
    g.strokeStyle = THEME.groove; g.lineCap = 'square';
    g.lineWidth = Math.max(2.5, p * 0.085);
    g.beginPath();
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      const k = r * N + c;
      if (c < N - 1 && colors[k] !== colors[k + 1]) { g.moveTo(gx + (c + 1) * p, gy + r * p); g.lineTo(gx + (c + 1) * p, gy + (r + 1) * p); }
      if (r < N - 1 && colors[k] !== colors[k + N]) { g.moveTo(gx + c * p, gy + (r + 1) * p); g.lineTo(gx + (c + 1) * p, gy + (r + 1) * p); }
    }
    g.stroke();
    g.lineWidth = Math.max(2, p * 0.06);
    g.strokeRect(gx, gy, p * N, p * N);
    g.restore();

    // 4) Marks, misses and capsules.
    const late: (() => void)[] = [];
    for (let cell = 0; cell < N * N; cell++) {
      const r = rowOf(cell), c = colOf(cell);
      const x = gx + c * p + inset, y = gy + r * p + inset;
      const f = fxOf(cell);
      if (state.found.has(cell)) {
        const cx = x + ts / 2, cy = y + ts / 2;
        if (f?.kind === 'found') {
          const t = now - f.start;
          // Capsule pops up lit, Blip peeks out, the capsule settles to its compact size.
          const pop = ease(t / 220);
          const settle = ease((t - 1350) / 300);
          const scale = pop * (1.25 - 0.27 * settle);
          const light = t < 1350 ? Math.min(1, t / 160) : 1 - settle;
          const rise = t < 300 ? 0 : t < 520 ? ease((t - 300) / 220) : t < 1100 ? 1 : 1 - ease((t - 1100) / 220);
          const blink = t > 780 && t < 900 ? Math.sin(((t - 780) / 120) * Math.PI) : 0;
          late.push(() => {
            drawCapsule(g, cx, cy, ts, scale, light, t * 0.004);
            drawAlien(g, cx, cy - ts * 0.8 * scale * 0.5 + ts * 0.04, ts, rise, blink);
          });
        } else {
          drawCapsule(g, cx, cy, ts, 0.98, 0, 0);
        }
        continue;
      }
      if (state.misses.has(cell)) {
        drawEmptyRing(g, x, y, ts);
        if (f?.kind === 'miss') {
          const t = (now - f.start) / MISS_MS;
          g.fillStyle = rgba(THEME.miss, 0.45 * (1 - t));
          roundRect(g, x, y, ts, ts, ts * 0.1); g.fill();
        }
      }
      if (state.marks[cell]) {
        const s = f?.kind === 'mark' ? 0.55 + 0.45 * ease((now - f.start) / MARK_MS) : 1;
        drawMark(g, x, y, ts, s);
      } else if (f?.kind === 'unmark') {
        const t = (now - f.start) / MARK_MS;
        drawMark(g, x, y, ts, 1 - 0.4 * t, 1 - t);
      }
    }
    for (const fn of late) fn();
  }

  /** Centre of a tile in canvas CSS pixels (for floating labels). */
  cellCenter(cell: number) {
    const { x, y, pitch } = this.geom;
    return { x: x + (colOf(cell) + 0.5) * pitch, y: y + (rowOf(cell) + 0.5) * pitch };
  }
}
