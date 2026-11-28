// Draws the board: BLOQ's Build 8 frame and compartments, BLOQ's gem renders, region boundaries, white marks,
// red misses, aliens and the short effects. Reads PuzzleState; never changes it.

import type { PuzzleState } from '../game/state';
import { N, colOf, rowOf } from '../puzzle/rules';
import type { GridGeom } from '../ui/path';
import { brightenGem, drawAlien, drawCrystal, drawGem, drawMark, drawMissMark, paintBoard8, paintFrame, roundRect, setRenderScale } from './crystal';
import { compartmentImage, gemImage, gemRect, gemsReady } from './gems';
import { THEME, rgba } from './theme';

export const FOUND_MS = 1100;
export const MISS_MS = 650;
const MARK_MS = 130;
export const FINISH_MS = 1500;

interface Fx { kind: 'found' | 'miss' | 'mark' | 'unmark'; cell: number; start: number }

const ease = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

export class BoardView {
  private g: CanvasRenderingContext2D;
  private w = 0;
  private h = 0;
  private fx: Fx[] = [];
  private finishStart = -1;
  private bg: HTMLCanvasElement | null = null;
  private dpr = 1;
  /** A tap waiting for a possible second tap (drawn as a faint press ring). */
  pendingCell = -1;
  /** Grid geometry in canvas CSS pixels (for hit testing). */
  geom: GridGeom = { x: 0, y: 0, pitch: 1, n: N };
  private frame = { x: 0, y: 0, size: 0, rim: 0, pad: 0 };

  constructor(readonly canvas: HTMLCanvasElement) {
    this.g = canvas.getContext('2d')!;
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(3, window.devicePixelRatio || 1);
    this.w = rect.width; this.h = rect.height;
    this.canvas.width = Math.round(rect.width * this.dpr);
    this.canvas.height = Math.round(rect.height * this.dpr);
    this.g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    setRenderScale(this.dpr);
    // BLOQ Build 8 proportions: slim machined frame, compartments at one pitch.
    const size = Math.floor(Math.min(this.w, this.h));
    const rim = Math.max(6, size * 0.022);
    const pad = rim + Math.max(2, size * 0.006);
    const pitch = (size - pad * 2) / N;
    const x = Math.round((this.w - size) / 2), y = Math.round((this.h - size) / 2);
    this.frame = { x, y, size, rim, pad };
    this.geom = { x: x + pad, y: y + pad, pitch, n: N };
    this.bg = null;
    this.edgeKey = null;
  }

  /** The static board (frame + compartments + region lines), painted once per size and board. */
  private paintBackground(colors: readonly number[]) {
    const c = document.createElement('canvas');
    c.width = Math.ceil(this.w * this.dpr); c.height = Math.ceil(this.h * this.dpr);
    const g = c.getContext('2d')!;
    g.scale(this.dpr, this.dpr);
    const { x, y, size, rim, pad } = this.frame;
    const p = this.geom.pitch;
    const tile = compartmentImage();
    if (tile) paintBoard8(g, x, y, size, rim, p * 0.26, pad, p, tile, N);
    else paintFrame(g, x, y, size, size, size * 0.045, rim, 0);
    this.bg = c;
    this.bgKey = colors;
  }
  private bgKey: readonly number[] | null = null;
  private edgeKey: readonly number[] | null = null;
  private edges = new Path2D();

  /** Region boundaries along the compartment lips, drawn over the gems' edges so they read at a glance. */
  private regionEdges(colors: readonly number[]) {
    if (this.edgeKey === colors) return this.edges;
    const { x: gx, y: gy, pitch: p } = this.geom;
    const e = new Path2D();
    for (let r = 0; r < N; r++) for (let col = 0; col < N; col++) {
      const k = r * N + col;
      if (col < N - 1 && colors[k] !== colors[k + 1]) { e.moveTo(gx + (col + 1) * p, gy + r * p); e.lineTo(gx + (col + 1) * p, gy + (r + 1) * p); }
      if (r < N - 1 && colors[k] !== colors[k + N]) { e.moveTo(gx + col * p, gy + (r + 1) * p); e.lineTo(gx + (col + 1) * p, gy + (r + 1) * p); }
    }
    this.edges = e; this.edgeKey = colors;
    return e;
  }

  /** Starts a short effect on a tile. */
  play(kind: Fx['kind'], cell: number, now = performance.now()) {
    this.fx = this.fx.filter((f) => !(f.cell === cell && (f.kind === 'mark' || f.kind === 'unmark')));
    this.fx.push({ kind, cell, start: now });
  }
  playFinish(now = performance.now()) { this.finishStart = now; }
  resetFx() { this.fx = []; this.finishStart = -1; this.pendingCell = -1; }

  /** True while something is moving (the caller keeps drawing frames). */
  busy(now: number) {
    return this.fx.length > 0 || (this.finishStart >= 0 && now - this.finishStart < FINISH_MS + 200);
  }

  draw(state: PuzzleState, now: number) {
    const g = this.g;
    g.clearRect(0, 0, this.w, this.h);
    const colors = state.board.colors;
    if (!this.bg || this.bgKey !== colors) this.paintBackground(colors);
    g.drawImage(this.bg!, 0, 0, this.w, this.h);
    this.fx = this.fx.filter((f) => now - f.start < (f.kind === 'found' ? FOUND_MS : f.kind === 'miss' ? MISS_MS : MARK_MS));
    const fxOf = (cell: number) => this.fx.find((f) => f.cell === cell);
    const { x: gx, y: gy, pitch: p } = this.geom;
    const useGems = gemsReady();
    const rect = gemRect(p);
    const finishT = this.finishStart >= 0 ? now - this.finishStart : -1;
    const late: (() => void)[] = [];

    for (let cell = 0; cell < N * N; cell++) {
      const r = rowOf(cell), c = colOf(cell);
      let x = gx + c * p;
      const y = gy + r * p;
      const f = fxOf(cell);
      const miss = state.misses.has(cell);
      if (f?.kind === 'miss') {
        const t = (now - f.start) / MISS_MS;
        x += Math.sin(t * Math.PI * 6) * (1 - t) * p * 0.07;
      }
      const im = useGems ? gemImage(colors[cell]) : undefined;
      if (im) drawGem(g, im, x, y, p, rect);
      else drawCrystal(g, colors[cell], x + p * 0.05, y + p * 0.05, p * 0.9, false);

      // Finish: a wave of light crosses the crystals from the top left.
      if (finishT >= 0 && im && state.complete) {
        const delay = ((r + c) / 16) * (FINISH_MS * 0.55);
        const k = Math.sin(clamp01((finishT - delay) / (FINISH_MS * 0.4)) * Math.PI);
        brightenGem(g, im, x, y, rect, 0.7 * k);
      }

      if (state.found.has(cell)) {
        const t = f?.kind === 'found' ? now - f.start : Infinity;
        late.push(() => this.drawFound(g, x, y, p, t, im, rect));
        continue;
      }
      const marked = state.marks[cell];
      if (miss || marked) {
        // Darken the stone but keep its colour readable: lighter under a white X, deeper under a red one.
        g.fillStyle = `rgba(4,6,10,${miss ? 0.55 : 0.32})`;
        roundRect(g, x + p * 0.06, y + p * 0.06, p * 0.88, p * 0.88, p * 0.08); g.fill();
      }
      if (miss) {
        if (f?.kind === 'miss') {
          const t = (now - f.start) / MISS_MS;
          g.fillStyle = rgba(THEME.miss, 0.6 * (1 - t));
          roundRect(g, x + p * 0.04, y + p * 0.04, p * 0.92, p * 0.92, p * 0.1); g.fill();
          drawMissMark(g, x, y, p, 0.6 + 0.4 * ease(t * 2));
        } else drawMissMark(g, x, y, p);
        continue;
      }
      if (marked) {
        const s = f?.kind === 'mark' ? 0.55 + 0.45 * ease((now - f.start) / MARK_MS) : 1;
        drawMark(g, x, y, p, s * 1.12);
      } else if (f?.kind === 'unmark') {
        const t = (now - f.start) / MARK_MS;
        drawMark(g, x, y, p, 1.12 * (1 - 0.4 * t), 1 - t);
      }
      if (cell === this.pendingCell) {
        g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = Math.max(1.5, p * 0.05);
        roundRect(g, x + p * 0.08, y + p * 0.08, p * 0.84, p * 0.84, p * 0.1); g.stroke();
      }
    }
    // Region boundaries over the stones' edges: dark groove with a bright core.
    const edges = this.regionEdges(colors);
    g.save();
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(2,4,8,0.9)'; g.lineWidth = Math.max(3.5, p * 0.11); g.stroke(edges);
    g.strokeStyle = 'rgba(236,244,255,0.92)'; g.lineWidth = Math.max(1.4, p * 0.04); g.stroke(edges);
    g.restore();
    for (const fn of late) fn();
  }

  /** A found creature: the crystal lights briefly and the alien climbs out onto the tile, where it stays. */
  private drawFound(g: CanvasRenderingContext2D, x: number, y: number, p: number, t: number, im: CanvasImageSource | undefined, rect: { x: number; y: number; w: number }) {
    if (im && t < 500) brightenGem(g, im, x, y, rect, 0.8 * (1 - t / 500));
    // A dark pad under the alien so it reads on every colour, including diamond white.
    const cx = x + p / 2, cy = y + p / 2;
    const pad = g.createRadialGradient(cx, cy + p * 0.06, 0, cx, cy + p * 0.06, p * 0.46);
    pad.addColorStop(0, 'rgba(3,6,12,0.75)'); pad.addColorStop(0.7, 'rgba(3,6,12,0.45)'); pad.addColorStop(1, 'rgba(3,6,12,0)');
    g.fillStyle = pad; g.fillRect(x, y, p, p);
    const rise = t === Infinity ? 1 : ease((t - 80) / 380);
    const bounce = t === Infinity ? 0 : Math.sin(clamp01((t - 460) / 300) * Math.PI) * 0.06;
    const blink = t > 700 && t < 820 ? Math.sin(((t - 700) / 120) * Math.PI) : 0;
    const s = p * 0.98;
    // drawAlien draws the head above `rimY`, clipped there, so it appears to climb out of the stone.
    drawAlien(g, cx, cy + s * 0.33 - bounce * p, s, rise, blink);
  }

  /** Centre of a tile in canvas CSS pixels (for floating labels). */
  cellCenter(cell: number) {
    const { x, y, pitch } = this.geom;
    return { x: x + (colOf(cell) + 0.5) * pitch, y: y + (rowOf(cell) + 0.5) * pitch };
  }
}
