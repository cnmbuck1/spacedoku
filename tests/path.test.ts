import { describe, expect, it } from 'vitest';
import { cellAtPoint, cellsOnSegment } from '../src/ui/path';

const g = { x: 10, y: 20, pitch: 40, n: 9 };
const centre = (r: number, c: number) => [g.x + (c + 0.5) * g.pitch, g.y + (r + 0.5) * g.pitch] as const;

describe('finger paths', () => {
  it('finds the tile under a point', () => {
    expect(cellAtPoint(g, ...centre(3, 4))).toBe(31);
    expect(cellAtPoint(g, 0, 0)).toBe(-1);
  });

  it('a fast horizontal swipe in one sample reports every tile between', () => {
    expect(cellsOnSegment(g, ...centre(2, 0), ...centre(2, 8))).toEqual([19, 20, 21, 22, 23, 24, 25, 26]);
  });

  it('a diagonal swipe never jumps a tile corner-to-corner', () => {
    const cells = cellsOnSegment(g, ...centre(0, 0), ...centre(8, 8));
    let prev = 0;
    for (const c of cells) {
      const dr = Math.abs(Math.floor(c / 9) - Math.floor(prev / 9)), dc = Math.abs((c % 9) - (prev % 9));
      expect(dr + dc).toBeLessThanOrEqual(2);
      prev = c;
    }
    expect(cells).toContain(80);
  });

  it('a shallow diagonal visits each column on its way', () => {
    const cells = cellsOnSegment(g, ...centre(4, 0), g.x + 8.5 * g.pitch, g.y + 5.2 * g.pitch);
    const cols = new Set(cells.map((c) => c % 9));
    expect(cols.size).toBe(8);
  });

  it('ignores parts of a swipe outside the board', () => {
    const cells = cellsOnSegment(g, 0, g.y + 0.5 * g.pitch, g.x + 2.5 * g.pitch, g.y + 0.5 * g.pitch);
    expect(cells).toEqual([0, 1, 2]);
  });
});
