// A human-style deducer. It solves a board using only reasoning a player can do by looking at it, and writes
// down each step. It never guesses: a board that it cannot finish is rejected by the board tests.
//
// Techniques, simplest first (the deducer always uses the simplest one that makes progress):
//   single        a row, column or color has one open tile left, so its alien is there
//   lock          all open tiles of one unit lie inside another unit (for example every open Teal tile is in
//                 row 6), so that other unit's remaining tiles can be crossed out
//   set           the same idea for k units at once (two colors whose open tiles sit in the same two rows)
//   touch         every open tile of some group touches this tile, so an alien here would leave that group empty
//   contradiction an alien on this tile would cross out every open tile of some row, column or color
//   chain         an alien on this tile would force other aliens one after another (each the last open tile of
//                 its row, column or color), until some row, column or color has no open tile left (Expert)
//
// After every found alien the deducer crosses out its row, column, color and the eight tiles touching it (aliens
// never touch), as the player would.

import { COLORS, VOID, cellName, colOf, colorsOf, neighbours8, rowOf, sizeOf, type ColorGrid } from './rules';

export type StepKind = 'single' | 'lock' | 'touch' | 'set' | 'contradiction' | 'chain';

export interface Step {
  kind: StepKind;
  /** Player-facing explanation. */
  text: string;
  /** Creature found by this step. */
  place?: number;
  /** Tiles this step rules out (for a `single`, the follow-up cross-outs). */
  eliminate: number[];
  /** Size of the set for `lock` (1) and `set` (2+). */
  k?: number;
  /** The rows, columns or colors the reasoning is about (for outlining them in a hint). */
  why?: { type: 'row' | 'col' | 'color'; index: number }[];
  /** For `lock` and `set`: the rows, columns or colors that get crossed out (the other side of the reasoning). */
  where?: { type: 'row' | 'col' | 'color'; index: number }[];
}

export interface DeduceOptions {
  /** Largest set size to try (1 = locks only). Default 3. */
  maxSet?: number;
  /** Allow the "every open tile of a group touches this one" technique. Default true. */
  touch?: boolean;
  /** Allow the one-step contradiction technique. Default true. */
  contradiction?: boolean;
  /**
   * Allow chains: follow the forced aliens an alien here would cause, until a group runs out of tiles. Default
   * true (hints must finish every board); the grades turn it off below Expert.
   */
  chain?: boolean;
  /**
   * What the player already knows, for hints: aliens already found and tiles known to be empty. Found aliens are
   * placed (with their usual cross-outs) before the first step; neither adds a step.
   */
  start?: { creatures?: readonly number[]; out?: readonly number[] };
  /** Stop after this many steps (1 = just the next step, for a hint). Default: run to the end. */
  maxSteps?: number;
}

export interface DeduceResult {
  solved: boolean;
  steps: Step[];
  creatures: number[];
  /** Number of uses of each technique. */
  uses: Record<StepKind, number>;
}

type UnitType = 'row' | 'col' | 'reg';
interface Unit { type: UnitType; index: number; cells: number[] }

const whyOf = (u: Unit) => ({ type: u.type === 'reg' ? 'color' as const : u.type, index: u.index });
const unitName = (u: Unit) => (u.type === 'row' ? `row ${u.index + 1}` : u.type === 'col' ? `column ${u.index + 1}` : COLORS[u.index].name);
const plural = (t: UnitType) => (t === 'row' ? 'rows' : t === 'col' ? 'columns' : 'colors');
const listNames = (names: string[]) => (names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);

function combos<T>(items: T[], k: number, start = 0, acc: T[] = [], out: T[][] = []): T[][] {
  if (acc.length === k) { out.push(acc.slice()); return out; }
  for (let i = start; i < items.length; i++) { acc.push(items[i]); combos(items, k, i + 1, acc, out); acc.pop(); }
  return out;
}

export function deduce(grid: ColorGrid, opts: DeduceOptions = {}): DeduceResult {
  const maxSet = opts.maxSet ?? 3;
  const allowContradiction = opts.contradiction ?? true;
  const allowTouch = opts.touch ?? true;
  const allowChain = opts.chain ?? true;
  const N = sizeOf(grid);
  const CELLS = N * N;
  const name = (cell: number) => cellName(cell, N);
  // Cells outside a shaped board are never open.
  const open = Array.from({ length: CELLS }, (_, c) => grid[c] !== VOID);
  const creature = new Array<boolean>(CELLS).fill(false);
  const units: Unit[] = [];
  for (let i = 0; i < N; i++) units.push({ type: 'row', index: i, cells: Array.from({ length: N }, (_, c) => i * N + c) });
  for (let i = 0; i < N; i++) units.push({ type: 'col', index: i, cells: Array.from({ length: N }, (_, r) => r * N + i) });
  const regUnit = new Map<number, Unit>();
  for (const color of colorsOf(grid)) { const u: Unit = { type: 'reg', index: color, cells: [] }; units.push(u); regUnit.set(color, u); }
  if (regUnit.size !== N) return { solved: false, steps: [], creatures: [], uses: { single: 0, lock: 0, touch: 0, set: 0, contradiction: 0, chain: 0 } };
  grid.forEach((reg, cell) => { if (reg !== VOID) regUnit.get(reg)!.cells.push(cell); });
  const unitsOf = (cell: number) => [units[rowOf(cell, N)], units[N + colOf(cell, N)], regUnit.get(grid[cell])!];
  const unitOfType = (cell: number, t: UnitType) => (t === 'row' ? units[rowOf(cell, N)] : t === 'col' ? units[N + colOf(cell, N)] : regUnit.get(grid[cell])!);
  const cands = (u: Unit) => u.cells.filter((c) => open[c] && !creature[c]);
  const done = (u: Unit) => u.cells.some((c) => creature[c]);

  const steps: Step[] = [];
  const uses: Record<StepKind, number> = { single: 0, lock: 0, touch: 0, set: 0, contradiction: 0, chain: 0 };

  const place = (cell: number): number[] => {
    creature[cell] = true;
    const crossed: number[] = [];
    for (const u of unitsOf(cell)) for (const c of u.cells) if (c !== cell && open[c] && !creature[c]) { open[c] = false; crossed.push(c); }
    for (const c of neighbours8(cell, N)) if (open[c] && !creature[c]) { open[c] = false; crossed.push(c); }
    return crossed;
  };

  const findSingle = (): Step | null => {
    // Colors first: "this color has one tile left" is the most visible clue on the board.
    const order = [...units.slice(2 * N), ...units.slice(0, 2 * N)];
    for (const u of order) {
      if (done(u)) continue;
      const cs = cands(u);
      if (cs.length === 0) throw new Error(`Contradiction: ${unitName(u)} has no open tiles`);
      if (cs.length === 1) {
        const cell = cs[0];
        const crossed = place(cell);
        const total = u.cells.length;
        const why = u.type === 'reg' && total === 1
          ? `${unitName(u)} has only one tile on the whole board`
          : `${unitName(u)[0].toUpperCase()}${unitName(u).slice(1)} has only one open tile left`;
        const rest = listNames([...unitsOf(cell).map((x) => (x.type === 'reg' ? `the other ${unitName(x)} tiles` : unitName(x))), 'the tiles touching it']);
        return {
          kind: 'single', place: cell, eliminate: crossed, why: [whyOf(u)],
          text: `${why}, at ${name(cell)}. Reveal it, then cross out the rest of ${rest}.`,
        };
      }
    }
    return null;
  };

  const findSet = (k: number): Step | null => {
    const types: UnitType[] = ['reg', 'row', 'col'];
    for (const tx of types) {
      const xs = units.filter((u) => u.type === tx && !done(u));
      for (const ty of types) {
        if (ty === tx) continue;
        for (const group of combos(xs, k)) {
          const inGroup = new Set(group.flatMap(cands));
          const ys = new Map<Unit, true>();
          for (const c of inGroup) ys.set(unitOfType(c, ty), true);
          if (ys.size !== k) continue;
          const ysList = [...ys.keys()].sort((a, b) => a.index - b.index);
          const elim = ysList.flatMap(cands).filter((c) => !inGroup.has(c));
          if (elim.length === 0) continue;
          for (const c of elim) open[c] = false;
          const xn = group.map(unitName), yn = ysList.map(unitName);
          let text: string;
          if (k === 1) {
            const x = xn[0], y = yn[0];
            text = tx === 'reg'
              ? `Every open ${x} tile is in ${y}, so ${y}'s alien must be the ${x} one. Cross out the other tiles in ${y}.`
              : ty === 'reg'
                ? `Every open tile in ${x} is ${y}, so ${y}'s alien is in ${x}. Cross out the ${y} tiles outside ${x}.`
                : `Every open tile in ${x} is in ${y}, so they share an alien. Cross out the rest of ${y}.`;
          } else {
            const xLabel = tx === 'reg' ? `the open ${listNames(xn)} tiles` : `the open tiles of ${listNames(xn)}`;
            const yLabel = ty === 'reg' ? `${listNames(yn)}` : `${plural(ty)} ${listNames(ysList.map((u) => String(u.index + 1)))}`;
            text = `All ${xLabel} fit inside ${yLabel}. Those ${k} aliens use up ${yLabel}, so cross out every other open tile there.`;
          }
          return { kind: k === 1 ? 'lock' : 'set', k, eliminate: elim, text, why: group.map(whyOf), where: ysList.map(whyOf) };
        }
      }
    }
    return null;
  };

  const findContradiction = (): Step | null => {
    for (let cell = 0; cell < CELLS; cell++) {
      if (!open[cell] || creature[cell]) continue;
      const killed = new Set<number>([cell, ...neighbours8(cell, N)]);
      for (const u of unitsOf(cell)) for (const c of u.cells) if (open[c] && !creature[c]) killed.add(c);
      for (const u of units) {
        if (done(u) || unitsOf(cell).includes(u)) continue;
        if (cands(u).every((c) => killed.has(c))) {
          open[cell] = false;
          return {
            kind: 'contradiction', eliminate: [cell], why: [whyOf(u)],
            text: `An alien at ${name(cell)} would cross out every open tile of ${unitName(u)}, which needs an alien too. Cross it out.`,
          };
        }
      }
    }
    return null;
  };

  /**
   * Chains: suppose an alien at a tile, then keep placing every alien that becomes forced (the last open tile of a
   * row, column or color), with the usual cross-outs, until some row, column or color is left with nothing. The
   * shortest such chain over all tiles is used, so the explanation stays easy to follow.
   */
  const MAX_CHAIN = 4;
  const findChain = (): Step | null => {
    let best: { cell: number; forced: number[]; dead: Unit } | null = null;
    for (let cell = 0; cell < CELLS; cell++) {
      if (!open[cell] || creature[cell]) continue;
      const o = open.slice(), cr = creature.slice();
      const put = (c: number) => {
        cr[c] = true;
        for (const u of unitsOf(c)) for (const x of u.cells) if (x !== c && !cr[x]) o[x] = false;
        for (const x of neighbours8(c, N)) if (!cr[x]) o[x] = false;
      };
      const cs = (u: Unit) => u.cells.filter((x) => o[x] && !cr[x]);
      const fin = (u: Unit) => u.cells.some((x) => cr[x]);
      put(cell);
      const forced: number[] = [];
      let dead: Unit | null = null;
      for (let depth = 0; depth <= MAX_CHAIN && !dead; depth++) {
        dead = units.find((u) => !fin(u) && cs(u).length === 0) ?? null;
        if (dead || depth === MAX_CHAIN || (best && forced.length >= best.forced.length)) break;
        const u = units.find((x) => !fin(x) && cs(x).length === 1);
        if (!u) break;
        const c = cs(u)[0];
        forced.push(c);
        put(c);
      }
      if (dead && (!best || forced.length < best.forced.length)) best = { cell, forced, dead };
    }
    if (!best) return null;
    open[best.cell] = false;
    const via = best.forced.map(name);
    const chainText = via.length === 1 ? `force an alien at ${via[0]}` : `force aliens at ${listNames(via)}`;
    return {
      kind: 'chain', eliminate: [best.cell], why: [whyOf(best.dead)],
      text: `An alien at ${name(best.cell)} would ${chainText}, and then ${unitName(best.dead)} would have nowhere left. Cross it out.`,
    };
  };

  const findTouch = (): Step | null => {
    for (let cell = 0; cell < CELLS; cell++) {
      if (!open[cell] || creature[cell]) continue;
      const near = new Set(neighbours8(cell, N));
      for (const u of units) {
        if (done(u) || u.cells.includes(cell)) continue;
        const cs = cands(u);
        if (cs.length && cs.every((c) => near.has(c))) {
          open[cell] = false;
          const what = u.type === 'reg' ? `open ${unitName(u)} tile` : `open tile in ${unitName(u)}`;
          return {
            kind: 'touch', eliminate: [cell], why: [whyOf(u)],
            text: `Every ${what} touches ${name(cell)}. An alien there would leave ${unitName(u)} with nowhere to go, so cross it out.`,
          };
        }
      }
    }
    return null;
  };

  for (const c of opts.start?.out ?? []) if (!creature[c]) open[c] = false;
  for (const c of opts.start?.creatures ?? []) if (!creature[c]) { open[c] = true; place(c); }
  const maxSteps = opts.maxSteps ?? Infinity;

  try {
    for (;;) {
      if (units.slice(0, N).every(done) || steps.length >= maxSteps) break;
      let step = findSingle();
      if (!step && maxSet >= 1) step = findSet(1);
      if (!step && allowTouch) step = findTouch();
      for (let k = 2; !step && k <= maxSet; k++) step = findSet(k);
      if (!step && allowContradiction) step = findContradiction();
      if (!step && allowChain) step = findChain();
      if (!step) break;
      uses[step.kind]++;
      steps.push(step);
    }
  } catch {
    return { solved: false, steps, creatures: [], uses };
  }
  const creatures = creature.flatMap((v, i) => (v ? [i] : []));
  return { solved: creatures.length === N, steps, creatures, uses };
}
