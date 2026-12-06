// The puzzle catalog: difficulty grades, stable puzzle IDs, duplicate detection and the validator every puzzle
// must pass before it is admitted. Shared by the generator CLI (tools/catalog.ts), the tests and the game.

import { deduce, type DeduceResult, type Step } from './deduce';
import { COLORS, PALETTES, SIZES, checkSolution, colorArt, colorsOf, parseColorArt, regionsConnected, sizeOf, type ColorGrid } from './rules';
import { solutionCells, solve } from './solver';

/**
 * Difficulty is set by the reasoning a board needs, not by its size. Each grade allows the techniques of the
 * grades below it plus one more. A board's grade is the lowest grade whose techniques finish it with no guessing.
 */
export type Grade = 1 | 2 | 3 | 4 | 5;
export interface GradeInfo { name: string; maxSet: number; touch: boolean; contradiction: boolean; chain: boolean; teaches: string }
export const GRADES: Record<Grade, GradeInfo> = {
  1: { chain: false, name: 'Intro', maxSet: 0, touch: false, contradiction: false, teaches: 'last open tile of a row, column or color (after crossing out a found alien\'s row, column, color and neighbours)' },
  2: { chain: false, name: 'Easy', maxSet: 1, touch: true, contradiction: false, teaches: '+ a color inside one row or column (and the reverse), and a tile that touches every open tile of a group' },
  3: { chain: false, name: 'Medium', maxSet: 2, touch: true, contradiction: false, teaches: '+ two colors sharing two rows or columns' },
  4: { chain: false, name: 'Hard', maxSet: 3, touch: true, contradiction: true, teaches: '+ three-way sets and "an alien here would empty a group"' },
  5: { chain: true, name: 'Expert', maxSet: 3, touch: true, contradiction: true, teaches: '+ chains: an alien here would force other aliens until a group runs out of tiles' },
};

export const deduceAt = (grid: ColorGrid, grade: Grade): DeduceResult =>
  deduce(grid, { maxSet: GRADES[grade].maxSet, touch: GRADES[grade].touch, contradiction: GRADES[grade].contradiction, chain: GRADES[grade].chain });

/** Lowest grade that solves the board without guessing, or null if even Hard cannot. */
export function gradeOf(grid: ColorGrid): { grade: Grade; result: DeduceResult } | null {
  for (const g of [1, 2, 3, 4, 5] as Grade[]) {
    const result = deduceAt(grid, g);
    if (result.solved) return { grade: g, result };
  }
  return null;
}

/**
 * A finer difficulty score inside a grade: longer chains and more uses of the grade's hardest technique score
 * higher. Used to order puzzles inside a pack. Size adds only a little.
 */
export function difficultyScore(grade: Grade, r: DeduceResult, n: number): number {
  const hard = grade === 1 ? 0 : grade === 2 ? r.uses.lock + r.uses.touch : grade === 3 ? r.uses.set : grade === 4 ? r.uses.contradiction + r.uses.set : r.uses.chain * 2 + r.uses.contradiction;
  return grade * 1000 + hard * 40 + r.steps.length * 10 + n;
}

// ---- duplicates ----

/** The eight symmetries of a square board, as functions from (r, c) to the source cell. */
const SYMMETRIES: ((r: number, c: number, n: number) => number)[] = [
  (r, c, n) => r * n + c,
  (r, c, n) => c * n + (n - 1 - r),
  (r, c, n) => (n - 1 - r) * n + (n - 1 - c),
  (r, c, n) => (n - 1 - c) * n + r,
  (r, c, n) => r * n + (n - 1 - c),
  (r, c, n) => (n - 1 - r) * n + c,
  (r, c, n) => c * n + r,
  (r, c, n) => (n - 1 - c) * n + (n - 1 - r),
];

/**
 * Canonical form of a board's shape: colors renamed in order of first appearance, minimized over rotations and
 * reflections. Two boards with the same key are the same puzzle (a recolor, a rotation or a mirror of each other).
 */
export function canonicalKey(grid: ColorGrid): string {
  const n = sizeOf(grid);
  let best = '';
  for (const sym of SYMMETRIES) {
    const rename = new Map<number, string>();
    let s = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      const color = grid[sym(r, c, n)];
      if (!rename.has(color)) rename.set(color, String.fromCharCode(97 + rename.size));
      s += rename.get(color);
    }
    if (!best || s < best) best = s;
  }
  return `${n}:${best}`;
}

/** 53-bit FNV-1a style hash, printed as 10 base-36 digits. Stable across runs and platforms. */
function hash(s: string): string {
  let h1 = 0x811c9dc5, h2 = 0x01000193;
  for (let i = 0; i < s.length; i++) {
    const ch = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ ch, 0x5bd1e995) >>> 0;
  }
  return ((h2 & 0x1fffff) * 4294967296 + h1).toString(36).padStart(11, '0');
}

/** Stable puzzle ID derived from the canonical shape, so a recolored or rotated copy gets the same ID. */
export const puzzleId = (grid: ColorGrid) => `s${sizeOf(grid)}-${hash(canonicalKey(grid))}`;

// ---- records ----

/** One step of a deduction trace, compact: kind letter, the alien placed (if any) and the tiles crossed out. */
export const traceStep = (s: Step) => `${s.kind[0]}${s.k && s.k > 1 ? s.k : ''}${s.place !== undefined ? `@${s.place}` : ''}:${s.eliminate.join('.')}`;

export interface PuzzleRecord {
  id: string;
  n: number;
  /** Generator seed (reproduces the board with tools/catalog.ts), or null for a hand-made board. */
  seed: number | null;
  grade: Grade;
  score: number;
  /** Color art, one string per row (letters as in rules.ts). */
  art: string[];
  /** Alien cells, one per row, in row order. */
  solution: number[];
  /** No-guess deduction trace at the puzzle's grade (see traceStep). */
  trace: string[];
}

export function makeRecord(grid: ColorGrid, seed: number | null): PuzzleRecord | null {
  const g = gradeOf(grid);
  if (!g) return null;
  const n = sizeOf(grid);
  const sol = solve(grid, 2);
  if (sol.count !== 1) return null;
  return {
    id: puzzleId(grid), n, seed, grade: g.grade, score: difficultyScore(g.grade, g.result, n),
    art: colorArt(grid), solution: solutionCells(sol.solutions[0]), trace: g.result.steps.map(traceStep),
  };
}

/**
 * Every check a puzzle must pass to enter the catalog. Returns a list of problems (empty = admitted).
 *  - exactly N distinct crystal colors on an N×N board, from that size's palette, each group connected
 *  - an exhaustive solver finds exactly one solution (one alien per row, column and color, no two touching),
 *    and it is the stored one
 *  - the deducer, limited to the techniques of the stated grade, finishes with no guessing and reaches that
 *    solution; and the grade below cannot (so the grade is honest)
 *  - the stored ID matches the canonical shape
 */
export function validateRecord(rec: PuzzleRecord): string[] {
  const errs: string[] = [];
  let grid: number[];
  try { grid = parseColorArt(rec.art); } catch (e) { return [`art: ${(e as Error).message}`]; }
  const n = sizeOf(grid);
  if (n !== rec.n) errs.push(`size ${n} does not match n=${rec.n}`);
  if (!(SIZES as readonly number[]).includes(n)) errs.push(`unsupported size ${n}`);
  const colors = colorsOf(grid);
  if (colors.length !== n) errs.push(`${colors.length} crystal colors on a ${n}×${n} board`);
  const palette = PALETTES[n] ?? [];
  if (colors.some((c) => !palette.includes(c))) errs.push(`colors ${colors.map((c) => COLORS[c].key).join('')} are not the ${n}×${n} palette`);
  if (!regionsConnected(grid)) errs.push('a color group is split in two');
  const s = solve(grid, 2);
  if (s.count !== 1) errs.push(`${s.count === 0 ? 'no' : 'more than one'} solution`);
  else if (solutionCells(s.solutions[0]).join() !== rec.solution.join()) errs.push('stored solution is not the solver\'s');
  if (checkSolution(grid, rec.solution)) errs.push(`stored solution breaks a rule: ${checkSolution(grid, rec.solution)}`);
  const at = deduceAt(grid, rec.grade);
  if (!at.solved) errs.push(`not solvable without guessing at grade ${rec.grade}`);
  else if ([...at.creatures].sort((a, b) => a - b).join() !== [...rec.solution].sort((a, b) => a - b).join()) errs.push('deducer reached a different layout');
  if (rec.grade > 1 && deduceAt(grid, (rec.grade - 1) as Grade).solved) errs.push(`grade ${rec.grade} is too high: grade ${rec.grade - 1} solves it`);
  if (rec.id !== puzzleId(grid)) errs.push(`id ${rec.id} does not match the board (${puzzleId(grid)})`);
  return errs;
}

/** Validates a whole catalog, including duplicates across it. */
export function validateCatalog(recs: readonly PuzzleRecord[]): { errors: string[]; bySize: Record<number, { count: number; grades: Record<number, number> }> } {
  const errors: string[] = [];
  const seen = new Map<string, string>();
  const bySize: Record<number, { count: number; grades: Record<number, number> }> = {};
  for (const rec of recs) {
    for (const e of validateRecord(rec)) errors.push(`${rec.id}: ${e}`);
    const key = canonicalKey(parseColorArt(rec.art));
    const prev = seen.get(key);
    if (prev) errors.push(`${rec.id}: duplicate of ${prev}`);
    else seen.set(key, rec.id);
    const b = (bySize[rec.n] ??= { count: 0, grades: {} });
    b.count++; b.grades[rec.grade] = (b.grades[rec.grade] ?? 0) + 1;
  }
  return { errors, bySize };
}
