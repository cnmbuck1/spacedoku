// Opening pack validation: every level passes the catalog validator (N colors from its size's palette, connected
// groups, exactly one solution, a no-guess path at its grade and not below), the stored aliens are that solution,
// the levels are not duplicates of each other, and the lessons teach what they say.
import { describe, expect, it } from 'vitest';
import { LEVELS } from '../src/puzzle/boards';
import { GRADES, canonicalKey, deduceAt, makeRecord, validateRecord } from '../src/puzzle/catalog';
import { PALETTES, colorsOf, regionCells, sizeOf, touching } from '../src/puzzle/rules';
import { generate } from '../src/puzzle/generate';
import { solutionCells, solve } from '../src/puzzle/solver';

const sorted = (xs: readonly number[]) => [...xs].sort((a, b) => a - b);

describe.each(LEVELS)('level $number: $name', (lv) => {
  it('is an N×N board with exactly N crystal colors from its palette', () => {
    expect(sizeOf(lv.colors)).toBe(lv.n);
    expect(colorsOf(lv.colors)).toEqual([...PALETTES[lv.n]]);
  });

  it('passes the catalog validator at its stated grade', () => {
    const rec = makeRecord(lv.colors, null)!;
    expect(rec).not.toBeNull();
    expect(rec.grade).toBe(lv.grade);
    expect(validateRecord(rec)).toEqual([]);
  });

  it('has exactly one solution, and it is the stored hidden layout', () => {
    const res = solve(lv.colors, 2);
    expect(res.count).toBe(1);
    expect(sorted(solutionCells(res.solutions[0]))).toEqual(sorted(lv.creatures));
    const d = deduceAt(lv.colors, lv.grade);
    expect(d.solved).toBe(true);
    expect(sorted(d.creatures)).toEqual(sorted(lv.creatures));
  });

  it('has a written walkthrough and a lesson whose goals point at real aliens and crystals', () => {
    expect(lv.walkthrough.length).toBeGreaterThanOrEqual(4);
    expect(lv.lesson.at(-1)!.until).toBeUndefined();
    for (const st of lv.lesson.slice(0, -1)) expect(st.until).toBeDefined();
    const cell = ([r, c]: [number, number]) => (r - 1) * lv.n + (c - 1);
    for (const st of lv.lesson) {
      const g = st.until;
      if (!g) continue;
      if ('find' in g) expect(lv.creatures).toContain(cell(g.find));
      if ('crossOut' in g) expect(lv.creatures).toContain(cell(g.crossOut));
      if ('mark' in g) for (const rc of g.mark) expect(lv.creatures).not.toContain(cell(rc));
      if ('swatch' in g) expect(lv.colors.some((c) => 'ROYGTBVPW'[c] === g.swatch)).toBe(true);
    }
  });
});

describe('opening pack', () => {
  it('has no duplicates (recolors, rotations and mirrors count as the same board)', () => {
    expect(new Set(LEVELS.map((l) => canonicalKey(l.colors))).size).toBe(LEVELS.length);
  });

  it('starts on 6×6 and grows one size at a time', () => {
    const sizes = LEVELS.map((l) => l.n);
    expect(sizes.slice(0, 3)).toEqual([6, 6, 6]);
    for (let i = 1; i < sizes.length; i++) expect(sizes[i] - sizes[i - 1]).toBeGreaterThanOrEqual(0);
    for (let i = 1; i < sizes.length; i++) expect(sizes[i] - sizes[i - 1]).toBeLessThanOrEqual(1);
    expect(new Set(sizes)).toEqual(new Set([6, 7, 8, 9]));
  });

  it('level 1 opens on a single red crystal, and each cross-out leaves one obvious next find', () => {
    const lv = LEVELS[0];
    const sizes = regionCells(lv.colors).filter((r) => r.length);
    expect(sizes.filter((r) => r.length === 1)).toEqual([[2]]); // row 1, column 3
    expect(lv.colors[2]).toBe(0); // Red
    const d = deduceAt(lv.colors, 1);
    expect(d.steps.every((s) => s.kind === 'single')).toBe(true);
    expect(d.steps[0].place).toBe(2);
    expect(d.steps[1].place).toBe(10); // Green, row 2 column 5: isolated by the Red alien's neighbours
  });

  it('level 2 cannot start with a free crystal and opens by isolating Yellow in column 1', () => {
    const lv = LEVELS[1];
    expect(Math.min(...regionCells(lv.colors).filter((r) => r.length).map((r) => r.length))).toBeGreaterThan(1);
    expect(deduceAt(lv.colors, 1).solved).toBe(false);
    const d = deduceAt(lv.colors, 2);
    expect(d.steps[0].kind).toBe('lock');
    expect(d.steps[0].text).toMatch(/^Every open Yellow tile is in column 1/);
  });

  it('level 3 needs color-in-a-column and row-of-one-color locks, and a touching step', () => {
    const d = deduceAt(LEVELS[2].colors, 2);
    const locks = d.steps.filter((s) => s.kind === 'lock').map((s) => s.text);
    expect(locks.some((t) => /tile is in column/.test(t))).toBe(true);
    expect(locks.some((t) => /^Every open tile in row/.test(t))).toBe(true);
    expect(d.uses.touch).toBeGreaterThan(0);
  });

  it('every level regenerates from its seed', () => {
    for (const lv of LEVELS) {
      const g = [generate(lv.n, lv.seed, { singleton: true }), generate(lv.n, lv.seed, { singleton: false }), generate(lv.n, lv.seed)];
      expect(g.some((x) => x && x.join() === lv.colors.join())).toBe(true);
    }
  });

  it('no two aliens touch on any level', () => {
    for (const lv of LEVELS) for (const a of lv.creatures) for (const b of lv.creatures) expect(a !== b && touching(a, b, lv.n)).toBe(false);
  });

  it('difficulty rises by technique, not by size', () => {
    expect(LEVELS.map((l) => l.grade)).toEqual([1, 2, 2, 1, 2, 2, 3, 2, 2, 3]);
    expect(GRADES[2].touch).toBe(true);
    expect(GRADES[1].maxSet).toBe(0);
  });
});
