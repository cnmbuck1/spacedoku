// The puzzle pipeline: generator determinism, the validator's checks, duplicate detection, and the shipped
// sample catalog (every puzzle passes, all four sizes present, no duplicates with each other or the pack).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LEVELS } from '../src/puzzle/boards';
import { canonicalKey, makeRecord, puzzleId, validateCatalog, validateRecord, type PuzzleRecord } from '../src/puzzle/catalog';
import { COMPACT_SPAN, generate, groupSpan } from '../src/puzzle/generate';
import { colorArt, colorsOf, parseColorArt, shapeOf } from '../src/puzzle/rules';

const sample = JSON.parse(readFileSync('src/puzzle/catalog/sample.json', 'utf8')) as { puzzles: PuzzleRecord[] };
const load = (name: string) => (JSON.parse(readFileSync(`src/puzzle/catalog/${name}.json`, 'utf8')) as { puzzles: PuzzleRecord[] }).puzzles;
const compact = ['compact-deep', 'compact-summit', 'compact-plateau', 'compact-shaped', 'compact-frontier', 'compact-frontier-shaped', 'compact-expanse', 'compact-expanse-shaped'].flatMap(load);

describe('duplicates', () => {
  const grid = LEVELS[0].colors;
  const n = 6;
  const rot = grid.map((_, k) => grid[(n - 1 - (k % n)) * n + Math.floor(k / n)]);
  const mirror = grid.map((_, k) => grid[Math.floor(k / n) * n + (n - 1 - (k % n))]);
  const recolor = grid.map((c) => ({ 0: 8, 8: 0, 2: 3, 3: 2 } as Record<number, number>)[c] ?? c);

  it('a recolor, rotation or mirror is the same puzzle with the same ID', () => {
    for (const g of [rot, mirror, recolor]) {
      expect(canonicalKey(g)).toBe(canonicalKey(grid));
      expect(puzzleId(g)).toBe(puzzleId(grid));
    }
    expect(puzzleId(LEVELS[1].colors)).not.toBe(puzzleId(grid));
  });

  it('validateCatalog reports a duplicate', () => {
    const a = makeRecord(grid, null)!;
    const b = makeRecord(recolor, null)!;
    expect(validateCatalog([a, b]).errors.some((e) => /duplicate/.test(e))).toBe(true);
  });
});

describe('validator', () => {
  const good = makeRecord(LEVELS[1].colors, null)!;

  it('admits a good puzzle', () => expect(validateRecord(good)).toEqual([]));

  it('rejects the wrong number of colors', () => {
    const art = colorArt(LEVELS[1].colors).map((r) => r.replace(/W/g, 'B'));
    expect(validateRecord({ ...good, art }).join()).toMatch(/5 crystal colors/);
  });

  it('rejects a board with more than one solution', () => {
    // Swap two tiles so a second layout appears.
    const g = parseColorArt(['RYGBPW', 'RYGBPW', 'RYGBPW', 'RYGBPW', 'RYGBPW', 'RYGBPW']);
    const errs = validateRecord({ ...good, art: colorArt(g), id: puzzleId(g) });
    expect(errs.join()).toMatch(/more than one solution/);
  });

  it('rejects an inflated grade, and a grade too low to finish without guessing', () => {
    expect(validateRecord({ ...good, grade: 3 }).join()).toMatch(/too high/);
    expect(validateRecord({ ...good, grade: 1 }).join()).toMatch(/without guessing/);
  });

  it('rejects a stale ID', () => expect(validateRecord({ ...good, id: 's6-0' }).join()).toMatch(/does not match/));
});

describe('generator', () => {
  it('is reproducible from (size, seed)', () => {
    for (const n of [6, 7, 8, 9]) {
      const seed = sample.puzzles.find((p) => p.n === n)!.seed!;
      expect(colorArt(generate(n, seed)!)).toEqual(sample.puzzles.find((p) => p.n === n && p.seed === seed)!.art);
    }
    // Compact boards (levels 101+) come back from (size, seed) with the compact span, shaped ones with their shape.
    for (const r of [compact.find((p) => p.n === 10)!, compact.find((p) => p.n === 8)!, compact.find((p) => shapeOf(parseColorArt(p.art)) === 'heart')!]) {
      expect(colorArt(generate(r.n, r.seed!, { span: COMPACT_SPAN[r.n], shape: shapeOf(parseColorArt(r.art)) })!)).toEqual(r.art);
    }
  });

  it('keeps every color of a compact board inside its span, and still finds unique boards', () => {
    let made = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const g = generate(7, seed, { span: COMPACT_SPAN[7] });
      if (!g) continue;
      made++;
      for (const c of colorsOf(g)) {
        const [h, w] = groupSpan(g, 7, c);
        expect(Math.min(h, w)).toBeLessThanOrEqual(COMPACT_SPAN[7].short);
        expect(Math.max(h, w)).toBeLessThanOrEqual(COMPACT_SPAN[7].long);
      }
    }
    expect(made).toBeGreaterThan(3);
  });
});

describe('sample catalog', () => {
  it('covers all four sizes and passes every check, with no duplicates of the pack or each other', () => {
    const pack = LEVELS.map((l) => makeRecord(l.colors, null)!);
    const { errors, bySize } = validateCatalog([...pack, ...sample.puzzles]);
    expect(errors).toEqual([]);
    for (const n of [6, 7, 8, 9]) expect(bySize[n].count).toBeGreaterThanOrEqual(20);
  }, 120000);
});

describe('compact catalogs (levels 101–1400)', () => {
  it('pass every check, use the 10-color palette on 10×10, and repeat nothing already in the game', () => {
    const pack = LEVELS.map((l) => makeRecord(l.colors, null)!);
    const { errors, bySize } = validateCatalog([...pack, ...sample.puzzles, ...load('early'), ...compact]);
    expect(errors).toEqual([]);
    expect(bySize[10].count).toBeGreaterThanOrEqual(40);
  }, 480000);
});
