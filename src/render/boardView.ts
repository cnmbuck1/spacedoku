// Draws the board: BLOQ's Build 8 frame and compartments, BLOQ's gem renders, region boundaries, white marks,
// red misses, aliens, the swatch highlight, the empty-group cue and the short effects. Works for any N from 6
// to 10. Reads PuzzleState; never changes it.

import type { Group, PuzzleState } from '../game/state';
import { VOID, colOf, rowOf } from '../puzzle/rules';
import type { GridGeom } from '../ui/path';
import { brightenGem, drawAlien, drawCrystal, drawGem, drawSoftMark, drawMissMark, paintBoard8, paintFrame, roundRect, setRenderScale, type AlienLook, type AlienMood } from './crystal';
import { compartmentImage, gemImage, gemRect, gemsReady } from './gems';
import { CRYSTALS, THEME, rgba } from './theme';

/** How long a reveal animates. Input is never blocked while it plays. */
export const FOUND_MS = 1450;
/** One idle action of a found alien. */
const IDLE_MS = 700;
export const MISS_MS = 650;
const MARK_MS = 130;
/** Lights out: how long a crystal takes to light up, and how much later each step further from the alien starts. */
const LIGHT_MS = 420;
const LIGHT_STEP_MS = 130;
/** Below this a crystal's color and its boundaries show. */
const SHOWS = 0.5;
/** The cyan glow on tiles a hint changed, and the longer pulse on a tile a hint points at. */
export const HINT_MS = 1600;
const POINT_MS = 3600;
/** The guide's ghost swipe: one pass, a pause, a second pass, then gone. */
const GHOST_PASS_MS = 1300;
const GHOST_MS = GHOST_PASS_MS * 2 + 500;
const HINT_GLOW = '#5CF2FF';
/** Outline on the group a hint's reasoning is about: warm white marching ants, apart from the cyan glow on the X's. */
const REASON = '#FFF3C4';
export const FINISH_MS = 1500;
/** A Hint's step-back of the other tiles: how long it takes, and how dark it gets. */
const DIM_MS = 260;
const DIM_ALPHA = 0.5;
/** The highlight color for a selected swatch (BLOQ cyan, apart from every crystal and from the white X). */
const HILITE = '#5CF2FF';
/** The empty-group cue: a soft amber, so it reads as "check this" rather than as a miss. */
const WARN = '#FFB547';

interface Fx { kind: 'found' | 'miss' | 'mark' | 'unmark' | 'hint' | 'point' | 'sparkle'; cell: number; start: number }
const FX_MS: Record<Fx['kind'], number> = { found: FOUND_MS, miss: MISS_MS, mark: MARK_MS, unmark: MARK_MS, hint: HINT_MS, point: POINT_MS, sparkle: 900 };

const ease = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
/** Ease with a small overshoot, for the pop out of the crystal. */
const backOut = (t: number) => { const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };

/** One quick expression, k from 0 to 1: 0 blink, 1 antenna wiggle, 2 startled look around. */
function expression(kind: number, k: number): { mood: AlienMood; blink: number } {
  if (kind === 0) return { mood: {}, blink: k > 0.25 && k < 0.75 ? Math.sin(((k - 0.25) / 0.5) * Math.PI) : 0 };
  if (kind === 1) return { mood: { wiggle: Math.sin(k * Math.PI * 4) * (1 - k) }, blink: 0 };
  const bump = Math.sin(k * Math.PI);
  return { mood: { startle: bump * 0.8, look: Math.sin(k * Math.PI * 2) * 0.9 }, blink: 0 };
}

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

  /** A boss level: the frame's corner strips turn amber. */
  private boss = false;

  // ---- Lights out  ----
  /** When the light gets to each lit crystal. */
  private litAt = new Map<number, number>();
  /** Light spreads out from this tile (the alien just found). */
  lightFrom = -1;
  /** How dark a tile is right now: 1 in the dark, 0 lit, in between while light spreads. */
  private darkness(state: PuzzleState, cell: number, now: number): number {
    if (!state.lit) return 0;
    if (state.isDark(cell)) return 1;
    let f = this.litAt.get(cell);
    if (!f) {
      const d = this.lightFrom < 0 ? 0 : Math.hypot(rowOf(cell, this.n) - rowOf(this.lightFrom, this.n), colOf(cell, this.n) - colOf(this.lightFrom, this.n));
      f = now + (this.lightFrom < 0 ? 0 : 150 + d * LIGHT_STEP_MS);
      this.litAt.set(cell, f);
    }
    return 1 - ease((now - f) / LIGHT_MS);
  }
  private lighting(now: number) { for (const at of this.litAt.values()) if (now - at < LIGHT_MS) return true; return false; }
  setBoss(on: boolean) { if (on !== this.boss) { this.boss = on; this.bg = null; } }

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
    if (tile) paintBoard8(g, x, y, size, rim, p * 0.26, pad, p, tile, this.n, this.boss ? THEME.boss : this.accent);
    else paintFrame(g, x, y, size, size, size * 0.045, rim, 0);
    // A shaped board (cross or ring): the frame's metal fills the cells outside it, with a bevelled lip.
    if (this.voids.size) {
      const { x: gx, y: gy, n } = this.geom;
      const plate = g.createLinearGradient(x, y, x + size * 0.3, y + size);
      plate.addColorStop(0, '#2A303A'); plate.addColorStop(0.15, '#1C2129'); plate.addColorStop(1, '#10141A');
      g.fillStyle = plate;
      for (const k of this.voids) g.fillRect(gx + colOf(k, n) * p - 0.5, gy + rowOf(k, n) * p - 0.5, p + 1, p + 1);
      const lip = this.outline((k) => this.voids.has(k), 0, true);
      g.save(); g.lineCap = 'round';
      g.strokeStyle = 'rgba(0,0,0,0.7)'; g.lineWidth = Math.max(2.5, p * 0.08); g.stroke(lip);
      g.strokeStyle = 'rgba(200,215,235,0.28)'; g.lineWidth = 1; g.stroke(lip);
      g.restore();
    }
    this.bg = c;
    this.bgKey = colors;
  }
  private bgKey: readonly number[] | null = null;
  /** Cells outside a shaped board. */
  private voids = new Set<number>();
  private edgeKey: readonly number[] | null = null;
  private edges = new Path2D();
  private edgeShown = 0;

  /** Boundary segments of a set of cells (where a cell in the set meets one outside it or the board edge). */
  private outline(inSet0: (cell: number) => boolean, inset = 0, withVoid = false): Path2D {
    const { x: gx, y: gy, pitch: p, n } = this.geom;
    const e = new Path2D();
    // Outlines never take in the cells outside a shaped board (a row of a cross stops at its edge).
    const voids = this.voids;
    const inSet = (k: number) => inSet0(k) && (withVoid || !voids.has(k));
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
  private regionEdges(colors: readonly number[], shows: (cell: number) => boolean, shown: number) {
    if (this.edgeKey === colors && this.edgeShown === shown) return this.edges;
    const { x: gx, y: gy, pitch: p, n } = this.geom;
    const e = new Path2D();
    for (let r = 0; r < n; r++) for (let col = 0; col < n; col++) {
      const k = r * n + col;
      // Lights out: a boundary shows once the color on either side of it does.
      if (col < n - 1 && (shows(k) || shows(k + 1)) && colors[k] !== colors[k + 1] && colors[k] !== VOID && colors[k + 1] !== VOID) { e.moveTo(gx + (col + 1) * p, gy + r * p); e.lineTo(gx + (col + 1) * p, gy + (r + 1) * p); }
      if (r < n - 1 && (shows(k) || shows(k + n)) && colors[k] !== colors[k + n] && colors[k] !== VOID && colors[k + n] !== VOID) { e.moveTo(gx + col * p, gy + (r + 1) * p); e.lineTo(gx + (col + 1) * p, gy + (r + 1) * p); }
    }
    this.edges = e; this.edgeKey = colors; this.edgeShown = shown;
    return e;
  }

  /** Starts a short effect on a tile. */
  play(kind: Fx['kind'], cell: number, now = performance.now()) {
    const glow = kind === 'hint' || kind === 'point';
    this.fx = this.fx.filter((f) => !(f.cell === cell && (glow ? f.kind === kind : f.kind === 'mark' || f.kind === 'unmark')));
    this.fx.push({ kind, cell, start: now });
  }
  /** Drops any hint glow on a tile (it was just revealed). */
  clearGlow(cell: number) { this.fx = this.fx.filter((f) => !(f.cell === cell && (f.kind === 'hint' || f.kind === 'point'))); }
  playFinish(now = performance.now()) { this.finishStart = now; }
  resetFx() { this.litAt.clear(); this.lightFrom = -1; this.shiny.clear(); this.targets = new Set(); this.dim = 0; this.fx = []; this.finishStart = -1; this.pendingCell = -1; this.selected = -1; this.warn = []; this.reason = []; this.reasonWhere = []; this.focus = []; this.clearGuide(); }

  /** The species of alien hiding on this board (the collection), or undefined for Blip. */
  species: AlienLook | undefined;
  /** Found aliens that came out shiny (rare), drawn with `shinyLook`. */
  shiny = new Set<number>();
  shinyLook: AlienLook | undefined;
  /** The planet's color for the board's corner strips (boss levels stay amber). */
  private accent: string = THEME.accent;
  setAccent(c: string) { if (c !== this.accent) { this.accent = c; this.bg = null; } }

  /** Rows, columns or colors a hint's reasoning is about: they pulse, then keep a glow until the hint card closes. */
  reason: Group[] = [];
  /** Rows or columns a lesson step is about: a soft steady band, so the player sees where the tip applies. */
  focus: Group[] = [];
  private focusStart = 0;
  setFocus(groups: Group[], now = performance.now()) {
    const key = (gs: Group[]) => gs.map((x) => `${x.type}${x.index}`).join();
    if (key(groups) === key(this.focus)) return;
    this.focus = groups; this.focusStart = now;
  }
  /** Rows, columns or colors a hint clears: outlined with marching ants. */
  reasonWhere: Group[] = [];
  private reasonStart = 0;
  setReason(groups: Group[], where: Group[] = [], now = performance.now()) { this.reason = groups; this.reasonWhere = where; this.reasonStart = now; }

  /** Tiles a Hint asks the player to cross out: a bold white ring and a faint X on each until it gets its X, while
   *  the tiles the hint isn't about step back (Chris, 2026-12-29: the thin dashed ring was hard to see). */
  targets = new Set<number>();
  private targetStart = 0;
  setTargets(cells: number[], now = performance.now()) { this.targets = new Set(cells); this.targetStart = now; }
  /** How far the rest of the board has stepped back (0 to 1), and the tiles that stay bright. */
  private dim = 0;
  private dimAt = 0;
  private bright = new Set<number>();

  /** Eases the step-back in while a Hint has tiles left to cross out, and out again once they're done. */
  private stepBack(state: PuzzleState, now: number) {
    const open = [...this.targets].filter((c) => !state.marks[c] && !state.isRevealed(c));
    const on = open.length > 0 && !state.over && !state.complete;
    if (on) {
      const { colors } = state.board, { n } = state;
      this.bright = new Set([...open, ...state.found, ...this.fx.filter((f) => f.kind === 'point').map((f) => f.cell)]);
      for (const grp of this.reason) for (let k = 0; k < n * n; k++) {
        if ((grp.type === 'row' ? rowOf(k, n) : grp.type === 'col' ? colOf(k, n) : colors[k]) === grp.index) this.bright.add(k);
      }
    }
    const step = Math.min(50, Math.max(0, now - this.dimAt)) / DIM_MS;
    this.dimAt = now;
    this.dim = clamp01(this.dim + (on ? step : -step));
  }

  /** A square to cross out, for a Hint or the guide: readable on every crystal color, white and ice blue included. */
  private drawToCross(g: CanvasRenderingContext2D, x: number, y: number, p: number, t: number) {
    const a = clamp01(t / 250), k = 0.5 - 0.5 * Math.cos((t / 1100) * Math.PI * 2);
    const ring = () => { roundRect(g, x + p * 0.1, y + p * 0.1, p * 0.8, p * 0.8, p * 0.14); g.stroke(); };
    g.save();
    g.fillStyle = `rgba(4,8,16,${0.16 * a})`;
    roundRect(g, x + p * 0.1, y + p * 0.1, p * 0.8, p * 0.8, p * 0.14); g.fill();
    g.strokeStyle = `rgba(2,4,8,${0.85 * a})`; g.lineWidth = Math.max(4.5, p * 0.17); ring();
    g.strokeStyle = `rgba(255,255,255,${(0.85 + 0.15 * k) * a})`; g.lineWidth = Math.max(2.2, p * (0.07 + 0.025 * k)); ring();
    g.restore();
    drawSoftMark(g, x, y, p, 1, (0.25 + 0.45 * k) * a);
  }

  // ---- level 1 guide ----
  /** A crystal the guide wants revealed: a steady breathing ring until it's opened (-1 for none). */
  guidePulse = -1;
  private guidePulseStart = 0;
  setGuidePulse(cell: number, now = performance.now()) { if (cell !== this.guidePulse) { this.guidePulse = cell; this.guidePulseStart = now; } }
  /** Squares the guide asks the player to cross out: a ring each, like a Hint's, until crossed. */
  guideCells: number[] = [];
  private guideCellsStart = 0;
  setGuideCells(cells: number[], now = performance.now()) {
    if (cells.join() === this.guideCells.join()) return;
    this.guideCells = cells; this.guideCellsStart = now;
  }
  /** An alien whose eight touching squares the guide is explaining: spokes from it to each neighbour (-1 for none). */
  guideSpokes = -1;
  /** Which neighbours get a spoke (the still-open ones); empty for all eight. */
  private spokeTo: number[] = [];
  private spokesStart = 0;
  setGuideSpokes(cell: number, to: number[] = [], now = performance.now()) {
    if (cell !== this.guideSpokes) this.spokesStart = now;
    this.guideSpokes = cell; this.spokeTo = to;
  }
  /** A demonstration swipe: a ghost fingertip slides across these cells leaving faint X's, twice, then fades. */
  private ghost: { cells: number[]; start: number } | null = null;
  playGhostSwipe(cells: number[], now = performance.now()) { this.ghost = { cells, start: now }; }
  stopGhost() { this.ghost = null; }
  clearGuide() { this.guidePulse = -1; this.guideCells = []; this.guideSpokes = -1; this.ghost = null; }

  /** Sets the empty-group cue; a newly flagged group fades in. */
  setWarn(groups: Group[], now = performance.now()) {
    const key = (gs: Group[]) => gs.map((x) => `${x.type}${x.index}`).join();
    if (key(groups) !== key(this.warn) && groups.length) this.warnStart = now;
    this.warn = groups;
  }

  /** True while something is moving (the caller keeps drawing frames). */
  busy(now: number) {
    return this.fx.length > 0 || this.lighting(now) || this.idling(this.lastState, now) || (this.finishStart >= 0 && now - this.finishStart < FINISH_MS + 200) || (this.warn.length > 0 && now - this.warnStart < 400) || ((this.reason.length > 0 || this.reasonWhere.length > 0) && now - this.reasonStart < 4000) || this.targets.size > 0 || this.dim > 0 || this.guidePulse >= 0 || this.guideCells.length > 0 || this.guideSpokes >= 0 || (this.ghost !== null && now - this.ghost.start < GHOST_MS) || (this.focus.length > 0 && now - this.focusStart < 1700);
  }

  draw(state: PuzzleState, now: number) {
    this.lastState = state;
    if (state.n !== this.n) this.setSize(state.n);
    const g = this.g;
    g.clearRect(0, 0, this.w, this.h);
    const colors = state.board.colors;
    if (!this.bg || this.bgKey !== colors) {
      this.voids = new Set(colors.flatMap((c, k) => (c === VOID ? [k] : [])));
      this.edgeKey = null;
      this.paintBackground(colors);
    }
    g.drawImage(this.bg!, 0, 0, this.w, this.h);
    this.fx = this.fx.filter((f) => now - f.start < FX_MS[f.kind]);
    const fxOf = (cell: number) => this.fx.find((f) => f.cell === cell && f.kind !== 'hint' && f.kind !== 'point' && f.kind !== 'sparkle');
    const { x: gx, y: gy, pitch: p, n } = this.geom;
    const useGems = gemsReady();
    const rect = gemRect(p);
    const finishT = this.finishStart >= 0 ? now - this.finishStart : -1;
    const late: (() => void)[] = [];
    const sel = this.selected;
    const dark = colors.map((_, cell) => this.darkness(state, cell, now));
    this.stepBack(state, now);

    for (let cell = 0; cell < n * n; cell++) {
      if (colors[cell] === VOID) continue;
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
      if (dark[cell] < 1) {
        if (im) drawGem(g, im, x, y, p, rect);
        else drawCrystal(g, colors[cell], x + p * 0.05, y + p * 0.05, p * 0.9, false);
      }
      if (dark[cell] > 0) {
        // The same unlit stone on every dark tile, so nothing about its color leaks through.
        g.save(); g.globalAlpha = dark[cell];
        const stone = g.createLinearGradient(x, y, x + p, y + p);
        stone.addColorStop(0, '#222B3A'); stone.addColorStop(0.5, '#141B27'); stone.addColorStop(1, '#0B1019');
        g.fillStyle = stone;
        roundRect(g, x + p * 0.05, y + p * 0.05, p * 0.9, p * 0.9, p * 0.1); g.fill();
        g.strokeStyle = 'rgba(150,175,215,0.2)'; g.lineWidth = 1; g.stroke();
        g.restore();
      }

      // Finish: a wave of light crosses the crystals from the top left.
      if (finishT >= 0 && im && state.complete) {
        const delay = ((r + c) / (2 * n - 2)) * (FINISH_MS * 0.55);
        const k = Math.sin(clamp01((finishT - delay) / (FINISH_MS * 0.4)) * Math.PI);
        brightenGem(g, im, x, y, rect, 0.7 * k);
      }
      // A selected swatch: the other colors step back a little, but stay readable for tracing rows and columns.
      if (sel >= 0 && colors[cell] !== sel && dark[cell] < 1) {
        g.fillStyle = 'rgba(4,6,10,0.28)';
        roundRect(g, x + p * 0.04, y + p * 0.04, p * 0.92, p * 0.92, p * 0.1); g.fill();
      }

      // A Hint's tiles to cross out: everything the hint isn't about steps back.
      if (this.dim > 0 && !this.bright.has(cell)) {
        g.fillStyle = `rgba(4,6,10,${DIM_ALPHA * this.dim})`;
        roundRect(g, x + p * 0.04, y + p * 0.04, p * 0.92, p * 0.92, p * 0.1); g.fill();
      }

      if (state.found.has(cell)) {
        const t = f?.kind === 'found' ? now - f.start : Infinity;
        late.push(() => this.drawFound(g, x, y, p, t, im, rect, colors[cell], cell, now));
        continue;
      }
      // A hint's X that hasn't landed yet (they land one by one) still shows the bare stone.
      const marked = state.marks[cell] && !(f?.kind === 'mark' && now < f.start);
      if (miss || marked) {
        // Eliminated: the stone's reflections dim but its colour stays, so each region's shape still reads.
        // Deeper under a red X (a miss).
        g.fillStyle = `rgba(6,8,16,${miss ? 0.58 : 0.52})`;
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
        late.push(() => drawSoftMark(g, x, y, p, s * 1.1));
      } else if (f?.kind === 'unmark') {
        const t = (now - f.start) / MARK_MS;
        late.push(() => drawSoftMark(g, x, y, p, 1.1 * (1 - 0.4 * t), 1 - t));
      }
      if (cell === this.pendingCell) {
        g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = Math.max(1.5, p * 0.05);
        roundRect(g, x + p * 0.08, y + p * 0.08, p * 0.84, p * 0.84, p * 0.1); g.stroke();
      }
    }
    // Lights out: where a lit color carries on into a dark crystal, a little of it spills over the edge.
    if (state.lit) for (let cell = 0; cell < n * n; cell++) {
      if (dark[cell] < SHOWS || colors[cell] === VOID) continue;
      const x = gx + colOf(cell, n) * p, y = gy + rowOf(cell, n) * p;
      for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        const r = rowOf(cell, n) + dr, c = colOf(cell, n) + dc, from = r * n + c;
        if (r < 0 || c < 0 || r >= n || c >= n || colors[from] !== colors[cell] || dark[from] >= SHOWS) continue;
        const reach = p * 0.42, ex = x + p / 2 + (dc * p) / 2, ey = y + p / 2 + (dr * p) / 2;
        const spill = g.createLinearGradient(ex, ey, ex - dc * reach, ey - dr * reach);
        const hue = CRYSTALS[colors[cell]].base;
        spill.addColorStop(0, rgba(hue, 0.95)); spill.addColorStop(0.35, rgba(hue, 0.5)); spill.addColorStop(1, rgba(hue, 0));
        g.save(); g.globalAlpha = 1 - dark[from]; g.fillStyle = spill;
        g.fillRect(dc > 0 ? x + p - reach : x + p * 0.06 * Math.abs(dr), dr > 0 ? y + p - reach : y + p * 0.06 * Math.abs(dc), dc ? reach : p * 0.88, dr ? reach : p * 0.88);
        g.restore();
      }
    }
    // Region boundaries over the stones' edges: dark groove with a bright core.
    const edges = this.regionEdges(colors, (k) => dark[k] < SHOWS, dark.filter((d) => d < SHOWS).length);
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

    // A Hint's tiles to cross out: a ring that breathes, gone as each one gets its X.
    for (const cell of this.targets) {
      if (state.marks[cell] || state.isRevealed(cell)) continue;
      this.drawToCross(g, gx + colOf(cell, n) * p, gy + rowOf(cell, n) * p, p, now - this.targetStart);
    }

    this.drawGuide(g, state, now);

    // A lesson's focus: the rows or columns it talks about, lit softly while the step shows (two pulses to start).
    if (this.focus.length && !this.reason.length && !this.reasonWhere.length) {
      const t = now - this.focusStart;
      const a = clamp01(t / 300);
      const pulse = t < 1600 ? 0.5 - 0.5 * Math.cos((t / 800) * Math.PI * 2) : 0;
      g.save();
      g.lineCap = 'round'; g.lineJoin = 'round';
      for (const grp of this.focus) {
        const inSet = (k: number) => grp.type === 'row' ? rowOf(k, n) === grp.index : grp.type === 'col' ? colOf(k, n) === grp.index : colors[k] === grp.index;
        for (let k = 0; k < n * n; k++) {
          if (!inSet(k) || this.voids.has(k) || state.marks[k] || state.misses.has(k) || state.found.has(k)) continue;
          const x = gx + colOf(k, n) * p, y = gy + rowOf(k, n) * p;
          g.fillStyle = `rgba(255,250,225,${(0.08 + 0.2 * pulse) * a})`;
          roundRect(g, x + p * 0.06, y + p * 0.06, p * 0.88, p * 0.88, p * 0.1); g.fill();
        }
        const path = this.outline(inSet, p * 0.03);
        g.shadowColor = rgba(REASON, 0.7 * a); g.shadowBlur = p * (0.12 + 0.25 * pulse);
        g.strokeStyle = rgba(REASON, 0.85 * a); g.lineWidth = Math.max(2.2, p * (0.06 + 0.03 * pulse)); g.stroke(path);
        g.shadowBlur = 0;
      }
      g.restore();
    }

    // A hint's reasoning. The group it's about pulses three times, then keeps a soft glow; the line it clears gets
    // marching ants. Both stay until the hint card closes.
    if (this.reason.length || this.reasonWhere.length) {
      const t = now - this.reasonStart;
      const a = clamp01(t / 300);
      const inGroup = (grp: Group) => (k: number) => grp.type === 'row' ? rowOf(k, n) === grp.index : grp.type === 'col' ? colOf(k, n) === grp.index : colors[k] === grp.index;
      g.save();
      g.lineCap = 'round'; g.lineJoin = 'round';
      const pulse = t < 2400 ? 0.5 - 0.5 * Math.cos((t / 800) * Math.PI * 2) : 0;
      for (const grp of this.reason) {
        const inSet = inGroup(grp);
        for (let k = 0; k < n * n; k++) {
          if (!inSet(k) || this.voids.has(k) || state.marks[k] || state.misses.has(k)) continue;
          const x = gx + colOf(k, n) * p, y = gy + rowOf(k, n) * p;
          g.fillStyle = `rgba(255,250,225,${(0.1 + 0.32 * pulse) * a})`;
          roundRect(g, x + p * 0.06, y + p * 0.06, p * 0.88, p * 0.88, p * 0.1); g.fill();
        }
        const path = this.outline(inSet, p * 0.03);
        g.shadowColor = rgba(REASON, 0.9 * a); g.shadowBlur = p * (0.15 + 0.3 * pulse);
        g.strokeStyle = rgba(REASON, a); g.lineWidth = Math.max(2.6, p * (0.07 + 0.04 * pulse)); g.stroke(path);
        g.shadowBlur = 0;
      }
      for (const grp of this.reasonWhere) {
        const path = this.outline(inGroup(grp), p * 0.03);
        g.strokeStyle = `rgba(2,4,8,${0.8 * a})`; g.lineWidth = Math.max(5, p * 0.14); g.stroke(path);
        g.strokeStyle = rgba(HINT_GLOW, a); g.lineWidth = Math.max(2.2, p * 0.06);
        g.setLineDash([p * 0.2, p * 0.11]); g.lineDashOffset = -Math.min(t, 4000) / 40; g.stroke(path); g.setLineDash([]);
      }
      g.restore();
    }

    // Hint glow: a cyan ring that swells and fades on each tile a hint changed; a slow pulse on a tile it points at.
    for (const f of this.fx) {
      if (f.kind === 'sparkle') {
        // An affirmation: a soft ring and a burst of ice-blue sparkles from the tile.
        const k = clamp01((now - f.start) / 900);
        const cx = gx + (colOf(f.cell, n) + 0.5) * p, cy = gy + (rowOf(f.cell, n) + 0.5) * p;
        g.save();
        g.strokeStyle = rgba(HINT_GLOW, 0.7 * (1 - k)); g.lineWidth = Math.max(1.5, p * 0.05);
        g.shadowColor = rgba(HINT_GLOW, 0.8); g.shadowBlur = p * 0.25;
        g.beginPath(); g.arc(cx, cy, p * (0.3 + 0.55 * ease(k)), 0, Math.PI * 2); g.stroke();
        g.restore();
        this.sparkles(g, cx, cy, p * 1.25, k, '#BDF7FF', f.cell);
        continue;
      }
      if (f.kind !== 'hint' && f.kind !== 'point') continue;
      const t = now - f.start;
      if (t < 0) continue;
      const x = gx + colOf(f.cell, n) * p, y = gy + rowOf(f.cell, n) * p;
      let a: number, grow: number;
      if (f.kind === 'hint') { const k = t / HINT_MS; a = k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85; grow = 0.05 * Math.sin(k * Math.PI); }
      else { const k = t / POINT_MS; a = (0.55 + 0.45 * Math.sin(t / 180)) * (k > 0.85 ? (1 - k) / 0.15 : 1); grow = 0.03 * Math.sin(t / 180); }
      g.save();
      g.shadowColor = rgba(HINT_GLOW, 0.9 * a); g.shadowBlur = p * 0.3;
      g.strokeStyle = rgba(HINT_GLOW, a); g.lineWidth = Math.max(2.4, p * 0.08);
      const inset = p * (0.05 - grow);
      roundRect(g, x + inset, y + inset, p - inset * 2, p - inset * 2, p * 0.14); g.stroke();
      g.restore();
    }

    // Swatch highlight: every tile of that color is ringed, marked, missed and revealed tiles included.
    if (sel >= 0) {
      g.save();
      g.lineJoin = 'round';
      for (let cell = 0; cell < n * n; cell++) {
        if (colors[cell] !== sel || dark[cell] >= SHOWS) continue;
        const x = gx + colOf(cell, n) * p, y = gy + rowOf(cell, n) * p;
        g.shadowColor = rgba(HILITE, 0.8); g.shadowBlur = p * 0.18;
        g.strokeStyle = HILITE; g.lineWidth = Math.max(2.2, p * 0.07);
        roundRect(g, x + p * 0.07, y + p * 0.07, p * 0.86, p * 0.86, p * 0.12); g.stroke();
      }
      g.restore();
    }
  }

  /** The level 1 guide's marks: rings to cross out, spokes to touching squares, the pulse, and the ghost swipe. */
  private drawGuide(g: CanvasRenderingContext2D, state: PuzzleState, now: number) {
    const { x: gx, y: gy, pitch: p, n } = this.geom;
    const at = (cell: number) => ({ x: gx + colOf(cell, n) * p, y: gy + rowOf(cell, n) * p });
    g.save();
    if (this.guideSpokes >= 0) {
      // Spokes from the alien to all eight neighbours; the corner ones are what new players miss.
      const t = now - this.spokesStart;
      const a = clamp01(t / 300), k = 0.5 - 0.5 * Math.cos((t / 1200) * Math.PI * 2);
      const o = at(this.guideSpokes);
      const cx = o.x + p / 2, cy = o.y + p / 2;
      g.lineCap = 'round';
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        const r = rowOf(this.guideSpokes, n) + dr, c = colOf(this.guideSpokes, n) + dc;
        if ((!dr && !dc) || r < 0 || r >= n || c < 0 || c >= n) continue;
        const nb = r * n + c;
        if (this.spokeTo.length ? !this.spokeTo.includes(nb) || state.marks[nb] || state.isRevealed(nb) : false) continue;
        const grow = clamp01((t - (dr && dc ? 350 : 0)) / 450);
        const diag = dr !== 0 && dc !== 0;
        const ex = cx + dc * p * 0.78 * grow, ey = cy + dr * p * 0.78 * grow;
        g.strokeStyle = `rgba(2,4,8,${0.7 * a})`; g.lineWidth = Math.max(4, p * 0.1);
        g.beginPath(); g.moveTo(cx + dc * p * 0.32, cy + dr * p * 0.32); g.lineTo(ex, ey); g.stroke();
        g.strokeStyle = rgba(diag ? REASON : HINT_GLOW, (0.75 + 0.25 * k) * a); g.lineWidth = Math.max(2, p * 0.05);
        g.shadowColor = rgba(diag ? REASON : HINT_GLOW, 0.9); g.shadowBlur = p * 0.15;
        g.beginPath(); g.moveTo(cx + dc * p * 0.32, cy + dr * p * 0.32); g.lineTo(ex, ey); g.stroke();
        g.shadowBlur = 0;
        if (grow >= 1) { g.fillStyle = rgba(diag ? REASON : HINT_GLOW, a); g.beginPath(); g.arc(ex, ey, Math.max(2.2, p * 0.06), 0, Math.PI * 2); g.fill(); }
      }
    }
    for (const cell of this.guideCells) {
      if (state.marks[cell] || state.isRevealed(cell)) continue;
      const { x, y } = at(cell);
      this.drawToCross(g, x, y, p, now - this.guideCellsStart);
    }
    if (this.guidePulse >= 0 && !state.isRevealed(this.guidePulse)) {
      // A crystal to double-tap: a ring that breathes, with a soft halo, until it's opened.
      const t = now - this.guidePulseStart;
      const k = 0.5 - 0.5 * Math.cos((t / 1000) * Math.PI * 2);
      const a = clamp01(t / 300);
      const { x, y } = at(this.guidePulse);
      g.shadowColor = rgba(HINT_GLOW, 0.95 * a); g.shadowBlur = p * (0.2 + 0.35 * k);
      g.strokeStyle = rgba(HINT_GLOW, (0.7 + 0.3 * k) * a); g.lineWidth = Math.max(2.6, p * (0.07 + 0.03 * k));
      const inset = p * (0.04 - 0.05 * k);
      roundRect(g, x + inset, y + inset, p - inset * 2, p - inset * 2, p * 0.14); g.stroke();
      g.shadowBlur = 0;
      g.fillStyle = `rgba(200,250,255,${0.1 + 0.16 * k})`;
      roundRect(g, x + p * 0.06, y + p * 0.06, p * 0.88, p * 0.88, p * 0.12); g.fill();
    }
    if (this.ghost) {
      const t = now - this.ghost.start;
      if (t >= GHOST_MS) this.ghost = null;
      else {
        const pass = t < GHOST_PASS_MS ? 0 : t >= GHOST_PASS_MS + 500 ? 1 : -1;
        if (pass >= 0) {
          const u = (t - pass * (GHOST_PASS_MS + 500)) / GHOST_PASS_MS;
          const cells = this.ghost.cells;
          const first = at(cells[0]), last = at(cells[cells.length - 1]);
          // Ease in and out along the line, a little past each end so the first and last squares are crossed too.
          const e = 0.5 - 0.5 * Math.cos(clamp01((u - 0.08) / 0.8) * Math.PI);
          const fx = first.x + p / 2 + (last.x - first.x) * e, fy = first.y + p / 2 + (last.y - first.y) * e;
          const fade = u < 0.08 ? u / 0.08 : u > 0.9 ? (1 - u) / 0.1 : 1;
          const along = cells.length > 1 ? e * (cells.length - 1) : 0;
          cells.forEach((cell, i) => {
            if (i > along + 0.25 || state.marks[cell] || state.isRevealed(cell)) return;
            const { x, y } = at(cell);
            drawSoftMark(g, x, y, p, 0.95, 0.55 * fade);
          });
          // Trail, then the fingertip.
          const grad = g.createLinearGradient(first.x + p / 2, first.y + p / 2, fx, fy);
          grad.addColorStop(0, 'rgba(255,255,255,0)'); grad.addColorStop(1, `rgba(255,255,255,${0.45 * fade})`);
          g.strokeStyle = grad; g.lineCap = 'round'; g.lineWidth = p * 0.22;
          g.beginPath(); g.moveTo(first.x + p / 2, first.y + p / 2); g.lineTo(fx, fy); g.stroke();
          g.shadowColor = 'rgba(255,255,255,0.9)'; g.shadowBlur = p * 0.3;
          g.fillStyle = `rgba(255,255,255,${0.78 * fade})`;
          g.beginPath(); g.arc(fx, fy, p * 0.2, 0, Math.PI * 2); g.fill();
          g.shadowBlur = 0;
          g.strokeStyle = `rgba(92,242,255,${0.9 * fade})`; g.lineWidth = Math.max(1.5, p * 0.04);
          g.beginPath(); g.arc(fx, fy, p * 0.26, 0, Math.PI * 2); g.stroke();
        }
      }
    }
    g.restore();
  }

  /**
   * A found alien: it pops out of the crystal in a burst of sparkles, hops, waves with a big smile, then does one
   * last expression (a blink, an antenna wiggle or a look around, picked per tile) and settles. Afterwards it
   * idles: every few seconds it blinks, wiggles, looks around or waves (see idleMood). A ring in the crystal's own
   * color stays round it so the tile still says which color it solved. Input is never blocked.
   */
  private drawFound(g: CanvasRenderingContext2D, x: number, y: number, p: number, t: number, im: CanvasImageSource | undefined, rect: { x: number; y: number; w: number }, color: number, cell: number, now: number) {
    if (im && t < 380) brightenGem(g, im, x, y, rect, 0.85 * (1 - t / 380));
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

    const s = p * 0.8;
    const variant = (cell * 7 + 3) % 3;
    let rise = 1, hop = 0, blink = 0;
    let mood: AlienMood = {};
    if (t !== Infinity) {
      // Sparkles burst out of the crystal.
      if (t < 650) this.sparkles(g, cx, cy, p, t / 650, look.hi, cell);
      rise = backOut(clamp01(t / 300));
      if (t >= 300 && t < 720) {
        // Hop: crouch, jump, land with a squash.
        const k = (t - 300) / 420;
        hop = k < 0.15 ? 0 : Math.sin(((k - 0.15) / 0.7) * Math.PI) * 0.16 * (k < 0.85 ? 1 : 0);
        mood.squash = k < 0.15 ? 1 - 0.15 * Math.sin((k / 0.15) * Math.PI) : k < 0.85 ? 1.08 : 1 - 0.12 * Math.sin(((k - 0.85) / 0.15) * Math.PI);
        mood.smile = 1;
      } else if (t >= 720 && t < 1180) {
        // Wave hello with a big smile.
        const k = (t - 720) / 460;
        mood.wave = k < 0.18 ? k / 0.18 : k > 0.82 ? (1 - k) / 0.18 : 1;
        mood.waveAngle = Math.sin(k * Math.PI * 6) * 1.6;
        mood.smile = 1;
        mood.tilt = Math.sin(k * Math.PI * 2) * 0.08;
      } else if (t >= 1180) {
        const k = clamp01((t - 1180) / (FOUND_MS - 1180));
        ({ mood, blink } = expression(variant, k));
      }
    } else {
      ({ mood, blink } = this.idleMood(cell, now));
    }
    // drawAlien draws the head above `rimY`, clipped there, so it appears to climb out of the stone.
    drawAlien(g, cx, cy + s * 0.36 - hop * p, s, rise, blink, { ...mood, species: this.shiny.has(cell) ? this.shinyLook : this.species });
  }

  /** A short burst of four-point sparkles from the tile's centre. */
  private sparkles(g: CanvasRenderingContext2D, cx: number, cy: number, p: number, k: number, hi: string, seed: number) {
    g.save();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + seed * 0.7;
      const d = p * (0.18 + 0.5 * ease(k)) * (0.8 + 0.3 * ((i * 37 + seed) % 5) / 5);
      const r = p * 0.07 * (1 - k) * (i % 2 ? 0.7 : 1);
      if (r <= 0.3) continue;
      const sx = cx + Math.cos(a) * d, sy = cy + Math.sin(a) * d;
      g.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.95)' : rgba(hi, 0.95);
      g.beginPath();
      g.moveTo(sx, sy - r); g.quadraticCurveTo(sx, sy, sx + r, sy); g.quadraticCurveTo(sx, sy, sx, sy + r);
      g.quadraticCurveTo(sx, sy, sx - r, sy); g.quadraticCurveTo(sx, sy, sx, sy - r); g.fill();
    }
    g.restore();
  }

  /** Idle timing for a found alien: a 700 ms action every few seconds, offset per tile so they don't move together. */
  private idleWindow(cell: number, now: number) {
    const period = 4200 + ((cell * 733) % 2600);
    const phase = (now + cell * 977) % period;
    return { period, phase, kind: Math.floor((now + cell * 977) / period + cell) % 4, active: phase < IDLE_MS, wait: phase < IDLE_MS ? 0 : period - phase };
  }

  private idleMood(cell: number, now: number): { mood: AlienMood; blink: number } {
    if (this.reduceMotion) return { mood: {}, blink: 0 };
    const w = this.idleWindow(cell, now);
    if (!w.active) return { mood: {}, blink: 0 };
    const k = w.phase / IDLE_MS;
    if (w.kind === 3) {
      const m = k < 0.2 ? k / 0.2 : k > 0.8 ? (1 - k) / 0.2 : 1;
      return { mood: { wave: m, waveAngle: Math.sin(k * Math.PI * 4) * 1.6, smile: 1 }, blink: 0 };
    }
    return expression(w.kind, k);
  }

  /** Milliseconds until some found alien starts an idle action (Infinity if none are found). */
  nextIdle(state: PuzzleState, now: number): number {
    if (this.reduceMotion) return Infinity;
    let best = Infinity;
    for (const cell of state.found) best = Math.min(best, this.idleWindow(cell, now).wait);
    return best;
  }

  /** True while an idle action is playing (the caller keeps drawing frames). */
  private idling(state: PuzzleState | null, now: number) {
    if (!state || this.reduceMotion) return false;
    for (const cell of state.found) if (this.idleWindow(cell, now).active) return true;
    return false;
  }
  private lastState: PuzzleState | null = null;
  private reduceMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /** Centre of a tile in canvas CSS pixels (for floating labels). */
  cellCenter(cell: number) {
    const { x, y, pitch, n } = this.geom;
    return { x: x + (colOf(cell, n) + 0.5) * pitch, y: y + (rowOf(cell, n) + 0.5) * pitch };
  }
}
