// Finger paths to board tiles. A fast swipe can move several tiles between two pointer events, so every tile
// the straight segment between samples passes through is reported, in order (a "supercover" grid walk).

export interface GridGeom { x: number; y: number; pitch: number; n: number }

/** Tile under a point, or -1 off the board. */
export function cellAtPoint(g: GridGeom, px: number, py: number): number {
  const c = Math.floor((px - g.x) / g.pitch), r = Math.floor((py - g.y) / g.pitch);
  return r >= 0 && r < g.n && c >= 0 && c < g.n ? r * g.n + c : -1;
}

/**
 * Every tile the segment (x0,y0)→(x1,y1) passes through, in travel order, excluding the starting tile.
 * When the segment passes exactly through a tile corner, both side tiles are included so nothing is skipped.
 */
export function cellsOnSegment(g: GridGeom, x0: number, y0: number, x1: number, y1: number): number[] {
  const out: number[] = [];
  const push = (r: number, c: number) => { if (r >= 0 && r < g.n && c >= 0 && c < g.n) out.push(r * g.n + c); };
  // Work in tile units.
  const ax = (x0 - g.x) / g.pitch, ay = (y0 - g.y) / g.pitch, bx = (x1 - g.x) / g.pitch, by = (y1 - g.y) / g.pitch;
  let c = Math.floor(ax), r = Math.floor(ay);
  const ec = Math.floor(bx), er = Math.floor(by);
  const dx = bx - ax, dy = by - ay;
  const sc = dx > 0 ? 1 : -1, sr = dy > 0 ? 1 : -1;
  const tdx = dx !== 0 ? Math.abs(1 / dx) : Infinity, tdy = dy !== 0 ? Math.abs(1 / dy) : Infinity;
  let tmx = dx !== 0 ? (dx > 0 ? c + 1 - ax : ax - c) * tdx : Infinity;
  let tmy = dy !== 0 ? (dy > 0 ? r + 1 - ay : ay - r) * tdy : Infinity;
  let guard = 0;
  while ((c !== ec || r !== er) && guard++ < 64) {
    if (Math.abs(tmx - tmy) < 1e-9) {
      // Through a corner: include both neighbours, then step diagonally.
      push(r, c + sc); push(r + sr, c);
      c += sc; r += sr; tmx += tdx; tmy += tdy;
    } else if (tmx < tmy) { c += sc; tmx += tdx; } else { r += sr; tmy += tdy; }
    push(r, c);
  }
  return out;
}
