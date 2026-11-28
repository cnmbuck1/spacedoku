// Board validation: every shipped board has exactly one solution under the three rules, the stored hidden
// locations are that solution, and the human-style deducer reaches it without guessing using only the
// techniques the board is meant to teach.
import { describe, expect, it } from 'vitest';
import { BOARDS } from '../src/puzzle/boards';
import { deduce } from '../src/puzzle/deduce';
import { CELLS, N, checkSolution, regionCells } from '../src/puzzle/rules';
import { solutionCells, solve } from '../src/puzzle/solver';

describe.each(BOARDS)('board $number: $name', (b) => {
  it('is a full 9×9 board with nine connected color regions', () => {
    expect(b.colors).toHaveLength(CELLS);
    const regions = regionCells(b.colors);
    expect(regions.every((r) => r.length > 0)).toBe(true);
    for (const cells of regions) {
      const set = new Set(cells);
      const seen = new Set([cells[0]]);
      const stack = [cells[0]];
      while (stack.length) {
        const c = stack.pop()!;
        for (const n of [c - N, c + N, c % N ? c - 1 : -1, c % N < N - 1 ? c + 1 : -1]) if (set.has(n) && !seen.has(n)) { seen.add(n); stack.push(n); }
      }
      expect(seen.size).toBe(cells.length);
    }
  });

  it('has exactly one solution, and it is the stored hidden layout', () => {
    const res = solve(b.colors, 2);
    expect(res.count).toBe(1);
    expect(solutionCells(res.solutions[0]).sort((x, y) => x - y)).toEqual([...b.creatures].sort((x, y) => x - y));
    expect(checkSolution(b.colors, b.creatures)).toBeNull();
  });

  it('can be solved step by step without guessing', () => {
    const d = deduce(b.colors, { maxSet: b.maxSet, contradiction: b.contradiction });
    expect(d.solved).toBe(true);
    expect(d.creatures.sort((x, y) => x - y)).toEqual([...b.creatures].sort((x, y) => x - y));
  });

  it('has a written walkthrough', () => {
    expect(b.walkthrough.length).toBeGreaterThanOrEqual(5);
  });
});

describe('lessons', () => {
  const [first, lock, chain] = BOARDS;

  it('First Find opens on a color with a single tile, the only one', () => {
    const sizes = regionCells(first.colors).map((r) => r.length);
    expect(sizes.filter((s) => s === 1)).toHaveLength(1);
    const d = deduce(first.colors, { maxSet: 1, contradiction: false });
    expect(d.steps[0].kind).toBe('single');
    expect(first.creatures).toContain(d.steps[0].place);
    // The first reveal's cross-outs immediately expose the second find.
    expect(d.steps[1].kind).toBe('single');
  });

  it('Color Lock has no free tile and must open with a color locked into a row or column', () => {
    expect(Math.min(...regionCells(lock.colors).map((r) => r.length))).toBeGreaterThan(1);
    const d = deduce(lock.colors, { maxSet: 1, contradiction: false });
    expect(d.steps[0].kind).toBe('lock');
    expect(d.steps[0].text).toMatch(/^Every open \w+ tile is in row \d/);
    expect(d.steps[1].kind).toBe('lock');
    expect(d.uses.lock).toBeGreaterThanOrEqual(3);
  });

  it('Chain of Deductions cannot be finished with single locks alone, but can with pairs', () => {
    expect(deduce(chain.colors, { maxSet: 1, contradiction: false }).solved).toBe(false);
    const d = deduce(chain.colors, { maxSet: 2, contradiction: false });
    expect(d.solved).toBe(true);
    expect(d.uses.set).toBeGreaterThanOrEqual(2);
    expect(d.steps.length).toBeGreaterThanOrEqual(10);
  });
});
