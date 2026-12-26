// Spacedoku rules, shared by the solver, the deducer, the generator, the game state and the tests.
//
// An N×N board (N = 6 to 10) of crystal tiles in exactly N colors. N aliens hide under the tiles:
//   1. exactly one alien in every row,
//   2. exactly one alien in every column,
//   3. exactly one alien in every color group,
//   4. no two aliens touch, not even diagonally.
//
// A board is a flat row-major array of color indices into COLORS; its size is sqrt(length).
//
// Shaped boards (levels 301+, Chris 2026-12-13): some cells can be VOID, outside the board (a cross or a ring).
// A void cell has no crystal, never holds an alien and belongs to no color. Rows and columns still need one alien.

export const MIN_N = 6;
export const MAX_N = 10;
export const SIZES = [6, 7, 8, 9, 10] as const;

export const rowOf = (cell: number, n: number) => Math.floor(cell / n);
export const colOf = (cell: number, n: number) => cell % n;
export const cellAt = (r: number, c: number, n: number) => r * n + c;

/** True when two different cells touch, sides or corners. */
export const touching = (a: number, b: number, n: number) =>
  a !== b && Math.abs(rowOf(a, n) - rowOf(b, n)) <= 1 && Math.abs(colOf(a, n) - colOf(b, n)) <= 1;

/** The up to eight cells touching a cell. */
export function neighbours8(cell: number, n: number): number[] {
  const r = rowOf(cell, n), c = colOf(cell, n);
  const out: number[] = [];
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
    const rr = r + dr, cc = c + dc;
    if ((dr || dc) && rr >= 0 && rr < n && cc >= 0 && cc < n) out.push(rr * n + cc);
  }
  return out;
}

/** Color index of a cell outside a shaped board. Art letter '.'. */
export const VOID = 10;
export const VOID_KEY = '.';
export const isVoid = (grid: ColorGrid, cell: number) => grid[cell] === VOID;

/** The ten crystal colors, in the fixed order the swatches use. `key` is the letter used in board art. */
export interface CrystalColor { key: string; name: string }
export const COLORS: readonly CrystalColor[] = [
  { key: 'R', name: 'Red' },
  { key: 'O', name: 'Orange' },
  { key: 'Y', name: 'Yellow' },
  { key: 'G', name: 'Green' },
  { key: 'T', name: 'Teal' },
  { key: 'B', name: 'Blue' },
  { key: 'V', name: 'Violet' },
  { key: 'P', name: 'Magenta' },
  { key: 'W', name: 'White' },
  { key: 'L', name: 'Lime' },
];

/**
 * The crystal colors each board size uses, in swatch order. Smaller boards drop the colors that are easiest to
 * confuse on a phone: Violet first (between Blue and Magenta), then Orange (between Red and Yellow), then Teal.
 * Only 10×10 adds Lime, a bright yellow-green between Yellow and Green (it replaced a dark Onyx that was hard to
 * see on the dark board, Chris 2026-12-16).
 */
export const PALETTES: Record<number, readonly number[]> = {
  6: [0, 2, 3, 5, 7, 8], // Red Yellow Green Blue Magenta White
  7: [0, 2, 3, 4, 5, 7, 8], // + Teal
  8: [0, 1, 2, 3, 4, 5, 7, 8], // + Orange
  9: [0, 1, 2, 3, 4, 5, 6, 7, 8], // + Violet
  10: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], // + Lime
};

/** Color index of every cell, row by row. */
export type ColorGrid = readonly number[];

/** Board size of a grid. */
export function sizeOf(grid: ColorGrid): number {
  const n = Math.round(Math.sqrt(grid.length));
  if (n * n !== grid.length) throw new Error(`Grid of ${grid.length} cells is not square`);
  return n;
}

/** The distinct colors on a board, in swatch order. */
export const colorsOf = (grid: ColorGrid): number[] => [...new Set(grid)].filter((c) => c !== VOID).sort((a, b) => a - b);

/** The outline of a board: square, or a shaped board's cross or ring. */
export type BoardShape = 'square' | 'cross' | 'ring' | 'diamond' | 'heart' | 'face' | 'star' | 'moon' | 'rocket' | 'crown' | 'butterfly' | 'ufo';
/** Every outline other than square, in the order shapeOf tries them. */
export const SHAPES = ['cross', 'ring', 'diamond', 'heart', 'face', 'star', 'moon', 'rocket', 'crown', 'butterfly', 'ufo'] as const;
/** The outlines of levels 1–600 and the weekend set's rotation (star, moon and rocket are for 601+, crown, butterfly and UFO for 1001+). */
export const CLASSIC_SHAPES = ['cross', 'ring', 'diamond', 'heart', 'face'] as const;
/** How a shape is named to the player, with its symbol (board tag, banner, map). */
export const SHAPE_NAMES: Record<Exclude<BoardShape, 'square'>, { name: string; mark: string }> = {
  cross: { name: 'Cross', mark: '✚' }, ring: { name: 'Ring', mark: '◯' }, diamond: { name: 'Diamond', mark: '◆' },
  heart: { name: 'Heart', mark: '♥' }, face: { name: 'Alien face', mark: '☻' },
  star: { name: 'Star', mark: '★' }, moon: { name: 'Crescent moon', mark: '☾' }, rocket: { name: 'Rocket', mark: '🚀' },
  crown: { name: 'Crown', mark: '♛' }, butterfly: { name: 'Butterfly', mark: '🦋' }, ufo: { name: 'UFO', mark: '🛸' },
};

/**
 * 9×9 outlines drawn as art ('X' is outside the board). Star, moon and rocket arrived with levels 601–1000
 * (Chris, 2026-12-19); crown, butterfly and UFO with levels 1001–1400 (2026-12-26). Every row and column keeps at least two tiles and every tile has a neighbour on the board.
 */
const SHAPE_ART = {
  heart: ['X...X...X', '.........', '.........', '.........', '.........', '.........', 'X.......X', 'XX.....XX', 'XXX...XXX'],
  face: ['X.......X', '.........', '..X...X..', '..X...X..', '.........', '..X...X..', '...XXX...', '.........', 'X.......X'],
  star: ['XXX...XXX', 'XXX...XXX', '.........', '.........', 'X.......X', 'XX.....XX', 'XX.....XX', 'X...X...X', 'X..XXX..X'],
  moon: ['XX.....XX', 'X........', '......XXX', '.....XXXX', '.....XXXX', '.....XXXX', '......XXX', 'X........', 'XX.....XX'],
  rocket: ['XXX...XXX', 'XX.....XX', 'XX.....XX', 'XX.....XX', 'XX.....XX', 'X.......X', '.........', '...X.X...', '..XX.XX..'],
  crown: ['.XXX.XXX.', '..X...X..', '..X...X..', '.........', '.........', '.........', '.........', 'X.......X', 'X.......X'],
  butterfly: ['...XXX...', '....X....', '.........', 'X.......X', 'XX.....XX', 'X.......X', '.........', '....X....', 'X..XXX..X'],
  ufo: ['XXX...XXX', 'XX.....XX', 'XX.....XX', 'X.......X', '.........', '.........', 'X.......X', 'XX.....XX', 'X..XXX..X'],
} as const;

/**
 * The void cells of a shape on an n×n board. Cross: a bite out of each corner (1×1 to 3×3 by size); diamond: corner triangles; heart and face: 9×9 art. Ring: a hole in
 * the middle, 2×2 on even sizes, the centre tile plus its four sides (a plus) on odd sizes.
 */
export function shapeMask(shape: BoardShape, n: number): Set<number> {
  const out = new Set<number>();
  if (shape === 'cross') {
    // Corner bites: 1×1 on 6×6 and 7×7, 2×2 on 8×8 and 9×9, 3×3 on 10×10.
    const k = n >= 10 ? 3 : n >= 8 ? 2 : 1;
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      const top = r < k, bottom = r >= n - k, left = c < k, right = c >= n - k;
      if ((top || bottom) && (left || right)) out.add(r * n + c);
    }
  } else if (shape === 'ring') {
    const m = Math.floor(n / 2);
    if (n % 2 === 0) for (const r of [m - 1, m]) for (const c of [m - 1, m]) out.add(r * n + c);
    else for (const [r, c] of [[m, m], [m - 1, m], [m + 1, m], [m, m - 1], [m, m + 1]]) out.add(r * n + c);
  } else if (shape === 'diamond') {
    // An octagon: a triangle off each corner (legs of 2 up to 8×8, 3 on 9×9, 4 on 10×10).
    const k = n >= 10 ? 4 : n === 9 ? 3 : 2;
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      const rr = Math.min(r, n - 1 - r), cc = Math.min(c, n - 1 - c);
      if (rr + cc < k) out.add(r * n + c);
    }
  } else if (shape in SHAPE_ART) {
    // Drawn for 9×9 (the only size these are generated at); other sizes get the 9×9 art centred, cropped.
    const art = SHAPE_ART[shape as keyof typeof SHAPE_ART];
    const off = Math.floor((n - 9) / 2);
    art.forEach((row, r) => [...row].forEach((ch, c) => {
      const R = r + off, C = c + off;
      if (ch === 'X' && R >= 0 && C >= 0 && R < n && C < n) out.add(R * n + C);
    }));
  }
  return out;
}

/** Which shape a board's void cells make (square when it has none). */
export function shapeOf(grid: ColorGrid): BoardShape {
  if (!grid.includes(VOID)) return 'square';
  const n = sizeOf(grid);
  for (const s of SHAPES) {
    const m = shapeMask(s, n);
    if (grid.every((g, i) => (g === VOID) === m.has(i))) return s;
  }
  return 'square';
}

/** Parse N lines of N color letters (spaces ignored) into a color grid. */
export function parseColorArt(art: readonly string[]): number[] {
  const n = art.length;
  if (n < MIN_N || n > MAX_N) throw new Error(`Board art has ${n} rows, expected ${MIN_N} to ${MAX_N}`);
  const out: number[] = [];
  art.forEach((raw, r) => {
    const line = raw.replace(/\s+/g, '');
    if (line.length !== n) throw new Error(`Row ${r + 1} has ${line.length} cells, expected ${n}`);
    for (const ch of line) {
      if (ch === VOID_KEY) { out.push(VOID); continue; }
      const i = COLORS.findIndex((c) => c.key === ch);
      if (i < 0) throw new Error(`Unknown color letter "${ch}" in row ${r + 1}`);
      out.push(i);
    }
  });
  return out;
}

export function colorArt(grid: ColorGrid): string[] {
  const n = sizeOf(grid);
  const out: string[] = [];
  for (let r = 0; r < n; r++) out.push(grid.slice(r * n, r * n + n).map((i) => (i === VOID ? VOID_KEY : COLORS[i].key)).join(''));
  return out;
}

/** Cells of each color, indexed by color (unused colors get an empty list). */
export function regionCells(grid: ColorGrid): number[][] {
  const out: number[][] = Array.from({ length: COLORS.length }, () => []);
  grid.forEach((reg, cell) => { if (reg !== VOID) out[reg].push(cell); });
  return out;
}

/** Player-facing name of a cell: "row 3, column 7". */
export const cellName = (cell: number, n: number) => `row ${rowOf(cell, n) + 1}, column ${colOf(cell, n) + 1}`;

/**
 * Checks a set of alien locations against the three rules. Returns null when valid,
 * otherwise a description of the first broken rule.
 */
export function checkSolution(grid: ColorGrid, creatures: readonly number[]): string | null {
  const n = sizeOf(grid);
  if (colorsOf(grid).length !== n) return `expected ${n} colors, got ${colorsOf(grid).length}`;
  if (creatures.length !== n) return `expected ${n} aliens, got ${creatures.length}`;
  if (creatures.some((c) => grid[c] === VOID)) return 'an alien is outside the board';
  const rows = new Set(creatures.map((c) => rowOf(c, n)));
  const cols = new Set(creatures.map((c) => colOf(c, n)));
  const regs = new Set(creatures.map((c) => grid[c]));
  if (rows.size !== n) return 'two aliens share a row';
  if (cols.size !== n) return 'two aliens share a column';
  if (regs.size !== n) return 'two aliens share a color';
  for (const a of creatures) for (const b of creatures) if (a < b && touching(a, b, n)) return 'two aliens touch';
  return null;
}

/** True when every color group is one orthogonally connected piece. */
export function regionsConnected(grid: ColorGrid): boolean {
  const n = sizeOf(grid);
  for (const cells of regionCells(grid)) {
    if (!cells.length) continue;
    const set = new Set(cells);
    const seen = new Set([cells[0]]);
    const stack = [cells[0]];
    while (stack.length) {
      const c = stack.pop()!;
      const r = rowOf(c, n), k = colOf(c, n);
      for (const x of [r > 0 ? c - n : -1, r < n - 1 ? c + n : -1, k > 0 ? c - 1 : -1, k < n - 1 ? c + 1 : -1]) {
        if (x >= 0 && set.has(x) && !seen.has(x)) { seen.add(x); stack.push(x); }
      }
    }
    if (seen.size !== cells.length) return false;
  }
  return true;
}
