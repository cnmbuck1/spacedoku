// Draws the board: BLOQ's Build 8 frame and compartments, BLOQ's gem renders, region boundaries, white marks,
// red misses, aliens, the swatch highlight, the empty-group cue and the short effects. Works for any N from 6
// to 9. Reads PuzzleState; never changes it.

import type { Group, PuzzleState } from '../game/state';
import { colOf, rowOf } from '../puzzle/rules';
import type { GridGeom } from '../ui/path';
import { brightenGem, drawAlien, drawCrystal, drawGem, drawMark, drawMissMark, paintBoard8, paintFrame, roundRect, setRenderScale, type AlienMood } from './crystal';
import { compartmentImage, gemImage, gemRect, gemsReady } from './gems';
import { CRYSTALS, THEME, rgba } from './theme';

/** How long a reveal animates. Input is never blocked while it plays. */
export const FOUND_MS = 760;
export const MISS_MS = 650;
const MARK_MS = 130;
export const FINISH_MS = 1500;
/** The highlight color for a selected swatch (BLOQ cyan, apart from every crystal and from the white X). */
const HILITE = '#5CF2FF';
/** The empty-group cue: a soft amber, so it reads as "check this" rather than as a miss. */
const WARN = '#FFB547';

interface Fx { kind: 'found' | 'miss' | 'mark' | 'unmark'; cell: number; start: number }

const ease = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

export class BoardView {
  private g: CanvasRenderingContext2D;
  private w = 0;
  private h = 0;
  private n = 9;
  private fx: Fx[] = [];
  private finishStart = -1;
  private bg: HTMLCanvasElement | null = null;
  private dpr = 1;
  /** A tap waiting for a possible second tap (drawn as a faint press ring). */
  pendingCell = -1;
  /** Color whose swatch is selected (its tiles are outlined), or -1. */
  selected = -1;
  /** Groups with no possible alien left, from PuzzleState.emptyGroups (drawn with a gentle amber cue). */
  warn: Group[] = [];
  private warnStart = 0;
  /** Grid geometry in canvas CSS pixels (for hit testing). */
  geom: GridGeom = { x: 0, y: 0, pitch: 1, n: 9 };
  private frame = { x: 0, y: 0, size: 0, rim: 0, pad: 0 };

  constructor(readonly canvas: HTMLCanvasElement) {
    this.g = canvas.getContext('2d')!;
  }

  /** Board size for the next layout. */
  setSize(n: number) { if (n !== this.n) { this.n = n; this.resize(); } }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(3, window.devicePixelRatio || 1);
    this.w = rect.width; this.h = rect.height;
    this.canvas.width = Math.round(rect.width * this.dpr);
    this.canvas.height = Math.round(rect.height * this.dpr);
    this.g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    setRenderScale(this.dpr);
    // BLOQ Build 8 proportions: slim machined frame, compartments at one pitch.
    const n = this.n;
    const size = Math.floor(Math.min(this.w, this.h));
    const rim = Math.max(6, size * 0.022);
    const pad = rim + Math.max(2, size * 0.006);
    const pitch = (size - pad * 2) / n;
    const x = Math.round((this.w - size) / 2), y = Math.round((this.h - size) / 2);
    this.frame = { x, y, size, rim, pad };
    this.geom = { x: x + pad, y: y + pad, pitch, n };
    this.bg = null;
    this.edgeKey = null;
  }

  /** The static board (frame + compartments), painted once per size and board. */
  private paintBackground(colors: readonly number[]) {
    const c = document.createElement('canvas');
    c.width = Math.ceil(this.w * this.dpr); c.height = Math.ceil(this.h * this.dpr);
    const g = c.getContext('2d')!;
    g.scale(this.dpr, this.dpr);
    const { x, y, size, rim, pad } = this.frame;
    const p = this.geom.pitch;
    const tile = compartmentImage();
    if (tile) paintBoard8(g, x, y, size, rim, p * 0.26, pad, p, tile, this.n);
    else paintFrame(g, x, y, size, size, size * 0.045, rim, 0);
    this.bg = c;
    this.bgKey = colors;
  }
  private bgKey: readonly number[] | null = null;
  private edgeKey: readonly number[] | null = null;
  private edges = new Path2D();

  /** Boundary segments of a set of cells (where a cell in the set meets one outside it or the board edge). */
  private outline(inSet: (cell: number) => boolean, inset = 0): Path2D {
    const { x: gx, y: gy, pitch: p, n } = this.geom;
    const e = new Path2D();
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      const k = r * n + c;
      if (!inSet(k)) continue;
      const x0 = gx + c * p + inset, x1 = gx + (c + 1) * p - inset, y0 = gy + r * p + inset, y1 = gy + (r + 1) * p - inset;
      if (r === 0 || !inSet(k - n)) { e.moveTo(x0, y0); e.lineTo(x1, y0); }
      if (r === n - 1 || !inSet(k + n)) { e.moveTo(x0, y1); e.lineTo(x1, y1); }
      if (c === 0 || !inSet(k - 1)) { e.moveTo(x0, y0); e.lineTo(x0, y1); }
      if (c === n - 1 || !inSet(k + 1)) { e.moveTo(x1, y0); e.lineTo(x1, y1); }
    }
    return e;
  }

  /** Region boundaries along the compartment lips, drawn over the gems' edges so they read at a glance. */
  private regionEdges(colors: readonly number[]) {
    if (this.edgeKey === colors) return this.edges;
    const { x: gx, y: gy, pitch: p, n } = this.geom;
    const e = new Path2D();
    for (let r = 0; r < n; r++) for (let col = 0; col < n; col++) {
      const k = r * n + col;
      if (col < n - 1 && colors[k] !== colors[k + 1]) { e.moveTo(gx + (col + 1) * p, gy + r * p); e.lineTo(gx + (col + 1) * p, gy + (r + 1) * p); }
      if (r < n - 1 && colors[k] !== colors[k + n]) { e.moveTo(gx + col * p, gy + (r + 1) * p); e.lineTo(gx + (col + 1) * p, gy + (r + 1) * p); }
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
  resetFx() { this.fx = []; this.finishStart = -1; this.pendingCell = -1; this.selected = -1; this.warn = []; }

  /** Sets the empty-group cue; a newly flagged group fades in. */
  setWarn(groups: Group[], now = performance.now()) {
    const key = (gs: Group[]) => gs.map((x) => `${x.type}${x.index}`).join();
    if (key(groups) !== key(this.warn) && groups.length) this.warnStart = now;
    this.warn = groups;
  }

  /** True while something is moving (the caller keeps drawing frames). */
  busy(now: number) {
    return this.fx.length > 0 || (this.finishStart >= 0 && now - this.finishStart < FINISH_MS + 200) || (this.warn.length > 0 && now - this.warnStart < 400);
  }

  draw(state: PuzzleState, now: number) {
    if (state.n !== this.n) this.setSize(state.n);
    const g = this.g;
    g.clearRect(0, 0, this.w, this.h);
    const colors = state.board.colors;
    if (!this.bg || this.bgKey !== colors) this.paintBackground(colors);
    g.drawImage(this.bg!, 0, 0, this.w, this.h);
    this.fx = this.fx.filter((f) => now - f.start < (f.kind === 'found' ? FOUND_MS : f.kind === 'miss' ? MISS_MS : MARK_MS));
    const fxOf = (cell: number) => this.fx.find((f) => f.cell === cell);
    const { x: gx, y: gy, pitch: p, n } = this.geom;
    const useGems = gemsReady();
    const rect = gemRect(p);
    const finishT = this.finishStart >= 0 ? now - this.finishStart : -1;
    const late: (() => void)[] = [];
    const sel = this.selected;

    for (let cell = 0; cell < n * n; cell++) {
      const r = rowOf(cell, n), c = colOf(cell, n);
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
        const delay = ((r + c) / (2 * n - 2)) * (FINISH_MS * 0.55);
        const k = Math.sin(clamp01((finishT - delay) / (FINISH_MS * 0.4)) * Math.PI);
        brightenGem(g, im, x, y, rect, 0.7 * k);
      }
      // A selected swatch: the other colors step back a little, but stay readable for tracing rows and columns.
      if (sel >= 0 && colors[cell] !== sel) {
        g.fillStyle = 'rgba(4,6,10,0.28)';
        roundRect(g, x + p * 0.04, y + p * 0.04, p * 0.92, p * 0.92, p * 0.1); g.fill();
      }

      if (state.found.has(cell)) {
        const t = f?.kind === 'found' ? now - f.start : Infinity;
        late.push(() => this.drawFound(g, x, y, p, t, im, rect, colors[cell], cell));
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
          late.push(() => drawMissMark(g, x, y, p, 0.6 + 0.4 * ease(t * 2)));
        } else late.push(() => drawMissMark(g, x, y, p));
        continue;
      }
      if (marked) {
        const s = f?.kind === 'mark' ? 0.55 + 0.45 * ease((now - f.start) / MARK_MS) : 1;
        late.push(() => drawMark(g, x, y, p, s * 1.12));
      } else if (f?.kind === 'unmark') {
        const t = (now - f.start) / MARK_MS;
        late.push(() => drawMark(g, x, y, p, 1.12 * (1 - 0.4 * t), 1 - t));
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

    // Gentle cue on a group with no possible alien left: a soft amber band, fading in.
    if (this.warn.length) {
      const a = clamp01((now - this.warnStart) / 400);
      g.save();
      g.lineCap = 'round'; g.lineJoin = 'round';
      for (const grp of this.warn) {
        const inSet = (k: number) => grp.type === 'row' ? rowOf(k, n) === grp.index : grp.type === 'col' ? colOf(k, n) === grp.index : colors[k] === grp.index;
        const path = this.outline(inSet, p * 0.03);
        g.strokeStyle = rgba(WARN, 0.28 * a); g.lineWidth = Math.max(5, p * 0.16); g.stroke(path);
        g.strokeStyle = rgba(WARN, 0.85 * a); g.lineWidth = Math.max(1.6, p * 0.045); g.setLineDash([p * 0.16, p * 0.1]); g.stroke(path);
        g.setLineDash([]);
      }
      g.restore();
    }

    for (const fn of late) fn();

    // Swatch highlight: every tile of that color is ringed, marked, missed and revealed tiles included.
    if (sel >= 0) {
      g.save();
      g.lineJoin = 'round';
      for (let cell = 0; cell < n * n; cell++) {
        if (colors[cell] !== sel) continue;
        const x = gx + colOf(cell, n) * p, y = gy + rowOf(cell, n) * p;
        g.shadowColor = rgba(HILITE, 0.8); g.shadowBlur = p * 0.18;
        g.strokeStyle = HILITE; g.lineWidth = Math.max(2.2, p * 0.07);
        roundRect(g, x + p * 0.07, y + p * 0.07, p * 0.86, p * 0.86, p * 0.12); g.stroke();
      }
      g.restore();
    }
  }

  /**
   * A found alien sits on its tile with one quick expression (a blink, an antenna wiggle or a startled look,
   * picked per tile) and then settles. A ring in the crystal's own color stays round it so the color still reads.
   */
  private drawFound(g: CanvasRenderingContext2D, x: number, y: number, p: number, t: number, im: CanvasImageSource | undefined, rect: { x: number; y: number; w: number }, color: number, cell: number) {
    if (im && t < 380) brightenGem(g, im, x, y, rect, 0.8 * (1 - t / 380));
    const cx = x + p / 2, cy = y + p / 2;
    // A dark pad under the alien so it reads on every color (white included), kept inside the stone's rim.
    const pad = g.createRadialGradient(cx, cy + p * 0.04, 0, cx, cy + p * 0.04, p * 0.4);
    pad.addColorStop(0, 'rgba(3,6,12,0.8)'); pad.addColorStop(0.72, 'rgba(3,6,12,0.55)'); pad.addColorStop(1, 'rgba(3,6,12,0)');
    g.fillStyle = pad;
    g.beginPath(); g.arc(cx, cy + p * 0.04, p * 0.4, 0, Math.PI * 2); g.fill();
    // The crystal's color as a ring, so a revealed tile still says which group it solved.
    const look = CRYSTALS[color];
    g.strokeStyle = look.base; g.lineWidth = Math.max(2, p * 0.075);
    roundRect(g, x + p * 0.075, y + p * 0.075, p * 0.85, p * 0.85, p * 0.14); g.stroke();
    g.strokeStyle = rgba(look.hi, 0.7); g.lineWidth = Math.max(1, p * 0.025);
    roundRect(g, x + p * 0.075, y + p * 0.075, p * 0.85, p * 0.85, p * 0.14); g.stroke();

    const done = t === Infinity;
    const rise = done ? 1 : ease(t / 240);
    const k = done ? 0 : clamp01((t - 260) / 440); // expression window, 260 to 700 ms
    const bump = Math.sin(k * Math.PI);
    const kind = (cell * 7 + 3) % 3;
    let blink = 0;
    const mood: AlienMood = {};
    if (kind === 0) blink = k > 0.3 && k < 0.7 ? Math.sin(((k - 0.3) / 0.4) * Math.PI) : 0;
    else if (kind === 1) mood.wiggle = Math.sin(k * Math.PI * 4) * (1 - k);
    else mood.startle = bump;
    const hop = kind === 2 ? bump * 0.05 : 0;
    const s = p * 0.8;
    // drawAlien draws the head above `rimY`, clipped there, so it appears to climb out of the stone.
    drawAlien(g, cx, cy + s * 0.36 - hop * p, s, rise, blink, mood);
  }

  /** Centre of a tile in canvas CSS pixels (for floating labels). */
  cellCenter(cell: number) {
    const { x, y, pitch, n } = this.geom;
    return { x: x + (colOf(cell, n) + 0.5) * pitch, y: y + (rowOf(cell, n) + 0.5) * pitch };
  }
}
