// Spacedoku puzzle state: marks, reveals, the two counters, the undo stack and the playtest record for one attempt.
// The renderer reads this; the gesture layer calls into it. It has no DOM or canvas code, so it is unit tested.

import { VOID, colOf, colorsOf, neighbours8, rowOf } from '../puzzle/rules';
import type { Level } from '../puzzle/boards';

export type RevealResult = 'found' | 'empty' | 'ignored';

/** A row, column or color group. `index` is the row, the column or the color index. */
export interface Group { type: 'row' | 'col' | 'color'; index: number }

/**
 * Challenge twists (Chris, 2026-12-13), for some Dailies and the weekend set:
 *   clean    No wrong marks: an X on a tile that hides an alien is refused and costs a miss.
 *   crosses  Crosses first: cross out every empty tile (an X on an alien costs a miss, as in clean); when the last
 *            empty tile gets its X, every alien still hidden pops out at once. A double-tap still opens a tile
 *            (Chris, 2026-12-16: refusing it read as broken), so a player sure of an alien can bring it out early.
 */
export type { Twist } from '../puzzle/daily';
import type { Twist } from '../puzzle/daily';

/** Misses allowed per attempt; the last one ends the attempt. */
export const MAX_MISSES = 3;

/** One undoable marking action: a tap or a whole drag. `to` is what each cell became. */
interface MarkAction { cells: number[]; to: boolean[] }

export interface MissRecord {
  board: string;
  cell: number;
  /** Time since the attempt started, ms. */
  at: number;
  /** Time between the two taps of the double-tap, ms. Very short gaps suggest a deliberate double-tap. */
  gap: number;
  /** Creatures found before the miss. */
  found: number;
}

export class PuzzleState {
  /** Board size. */
  readonly n: number;
  /** White deduction marks. */
  readonly marks: boolean[];
  readonly found = new Set<number>();
  /** Tiles revealed with no creature (shown as red Xs until the attempt ends). */
  readonly misses = new Set<number>();
  readonly missLog: MissRecord[] = [];
  startedAt: number;
  finishedAt: number | null = null;
  private undoStack: MarkAction[] = [];
  private readonly solution: Set<number>;

  /** X's refused because an alien was under them (clean and crosses twists). Each one is a miss. */
  readonly wrongMarks = new Set<number>();

  constructor(readonly board: Level, private now: () => number = () => performance.now(), readonly twist: Twist = 'none') {
    this.n = board.n;
    this.marks = new Array<boolean>(board.n * board.n).fill(false);
    this.solution = new Set(board.creatures);
    this.startedAt = now();
  }

  get foundCount() { return this.found.size; }
  get missCount() { return this.misses.size + this.wrongMarks.size; }
  get complete() { return this.found.size === this.n; }
  /** Misses this attempt allows: MAX_MISSES, plus one for each continue the player bought with a video. */
  get maxMisses() { return MAX_MISSES + this.continues; }
  get failed() { return this.missCount >= this.maxMisses; }
  /** The attempt is over (all found or out of misses): the board no longer takes input. */
  get over() { return this.complete || this.failed; }
  get canUndo() { return this.undoStack.length > 0 && !this.over; }

  isRevealed(cell: number) { return this.found.has(cell) || this.misses.has(cell); }
  /** A tile marking can change: not opened by a reveal, and the attempt is still running. */
  isMarkable(cell: number) { return cell >= 0 && this.board.colors[cell] !== VOID && !this.isRevealed(cell) && !this.over; }
  /** A cell outside a shaped board (cross or ring). */
  isVoid(cell: number) { return this.board.colors[cell] === VOID; }

  // ---- marking ----

  /**
   * Starts a swipe on `cell` (or off the board with -1). `erase` (the swipe began on the player's own X) clears X's
   * instead of placing them; the action stays the same until the finger lifts.
   */
  beginStroke(cell: number, erase = false): MarkStroke { return new MarkStroke(this, cell, erase); }

  /** X's placed by a hint: a swipe to erase leaves them alone. */
  readonly locked = new Set<number>();

  /** Toggles one tile's X as its own undo step (a committed single tap). Returns true if it changed. */
  toggleMark(cell: number): boolean {
    if (!this.isMarkable(cell)) return false;
    if (!this.marks[cell] && this.refuseMark(cell)) return false;
    this.marks[cell] = !this.marks[cell];
    this.commit({ cells: [cell], to: [this.marks[cell]] });
    return true;
  }

  /**
   * Under the clean and crosses twists, an X on an alien is refused: it counts as a miss (once per tile) and the
   * tile stays unmarked. Returns true when refused. Callers check `lastRefused` to play the feedback.
   */
  refuseMark(cell: number): boolean {
    if (this.twist === 'none' || !this.solution.has(cell)) return false;
    if (!this.wrongMarks.has(cell)) {
      this.wrongMarks.add(cell);
      const t = this.now();
      this.missLog.push({ board: this.board.id, cell, at: Math.round(t - this.startedAt), gap: -1, found: this.found.size });
      if (this.failed) this.finishedAt = t;
    }
    this.lastRefused = cell;
    return true;
  }
  /** The last tile whose X was refused, for the board's feedback; the app clears it. */
  lastRefused = -1;

  /** Crosses first: every empty tile is crossed out (and the attempt still running). */
  get allCrossed(): boolean {
    if (this.twist !== 'crosses' || this.over) return false;
    return this.board.colors.every((c, cell) => c === VOID || this.solution.has(cell) || this.marks[cell] || this.misses.has(cell));
  }

  /** Crosses first, once allCrossed: every alien comes out. Returns the cells, in reading order. */
  revealAll(): number[] {
    if (!this.allCrossed) return [];
    const out = [...this.solution].filter((c) => !this.found.has(c)).sort((a, b) => a - b);
    for (const c of out) this.found.add(c);
    this.finishedAt = this.now();
    return out;
  }

  /** Records a finished gesture. Internal: called by MarkStroke. */
  commit(action: MarkAction) { if (action.cells.length) this.undoStack.push(action); }

  setMark(cell: number, on: boolean) { this.marks[cell] = on; }

  /** Takes back the last undo step if it is a lone toggle of `cell` (a pending tap that turned into a swipe). */
  undoLastIf(cell: number) {
    const a = this.undoStack[this.undoStack.length - 1];
    if (a && a.cells.length === 1 && a.cells[0] === cell) { this.undoStack.pop(); this.marks[cell] = !a.to[0]; }
  }

  /** Undoes the last tap or drag. Never touches reveals, found creatures or misses. */
  undo(): number[] {
    if (this.over) return [];
    const a = this.undoStack.pop();
    if (!a) return [];
    const changed: number[] = [];
    a.cells.forEach((cell, i) => {
      if (this.marks[cell] === a.to[i] && this.isMarkable(cell)) { this.marks[cell] = !a.to[i]; changed.push(cell); }
    });
    return changed;
  }

  /** X's that Clear board would take off: the player's own (a hint's locked X's stay). */
  get clearable(): number[] {
    const out: number[] = [];
    this.marks.forEach((on, c) => { if (on && !this.locked.has(c)) out.push(c); });
    return out;
  }

  /**
   * Clear board (Chris, 2026-12-13; replaces Restart): takes off every X the player placed, as one undo step.
   * Found aliens, misses, refused X's, hints used and the clock all stay, so it can't dodge a miss or a star.
   */
  clearMarks(): number[] {
    if (this.over) return [];
    const cells = this.clearable;
    for (const c of cells) this.marks[c] = false;
    this.commit({ cells, to: cells.map(() => false) });
    return cells;
  }

  /** Colors whose alien has been found. */
  get foundColors(): Set<number> { return new Set([...this.found].map((c) => this.board.colors[c])); }

  /**
   * Groups that have no possible alien left on the visible board: a row, column or color with no alien found yet
   * where every crystal is crossed out, a confirmed miss, shares a row, column or color with a found alien, or touches one.
   * Uses only what the player can see (never the hidden layout), so it can only fire after a wrong white X.
   */
  emptyGroups(): Group[] {
    const { n } = this;
    const colors = this.board.colors;
    const fr = new Set<number>(), fc = new Set<number>(), fk = new Set<number>();
    for (const c of this.found) { fr.add(rowOf(c, n)); fc.add(colOf(c, n)); fk.add(colors[c]); }
    const near = new Set<number>();
    for (const c of this.found) for (const k of neighbours8(c, n)) near.add(k);
    const open = (cell: number) => colors[cell] !== VOID && !this.marks[cell] && !this.misses.has(cell) && !this.found.has(cell) && !near.has(cell)
      && !fr.has(rowOf(cell, n)) && !fc.has(colOf(cell, n)) && !fk.has(colors[cell]);
    const out: Group[] = [];
    for (let i = 0; i < n; i++) {
      if (!fr.has(i) && !Array.from({ length: n }, (_, k) => i * n + k).some(open)) out.push({ type: 'row', index: i });
    }
    for (let i = 0; i < n; i++) {
      if (!fc.has(i) && !Array.from({ length: n }, (_, k) => k * n + i).some(open)) out.push({ type: 'col', index: i });
    }
    for (const k of colorsOf(colors)) {
      if (!fk.has(k) && !colors.some((col, cell) => col === k && open(cell))) out.push({ type: 'color', index: k });
    }
    return out;
  }

  // ---- revealing ----

  /**
   * Opens an unmarked, unopened tile. Marked or already opened tiles, and any tap after the attempt ended, are
   * ignored and leave both counters unchanged.
   */
  reveal(cell: number, gap = 0): RevealResult {
    if (cell < 0 || this.isVoid(cell) || this.marks[cell] || this.isRevealed(cell) || this.over) return 'ignored';
    if (this.solution.has(cell)) {
      this.found.add(cell);
      if (this.complete) this.finishedAt = this.now();
      return 'found';
    }
    this.misses.add(cell);
    const t = this.now();
    this.missLog.push({ board: this.board.id, cell, at: Math.round(t - this.startedAt), gap: Math.round(gap), found: this.found.size });
    if (this.failed) this.finishedAt = t;
    return 'empty';
  }

  // ---- continue ----

  /** Continues used this attempt (each one came from a rewarded video on the Out-of-misses bar). */
  continues = 0;

  /** After running out of misses: allows one more miss so play picks up where it stopped. Every mark and reveal stays. */
  continueAfterFail(): boolean {
    if (!this.failed || this.complete) return false;
    this.continues++;
    this.finishedAt = null;
    return true;
  }

  // ---- hints ----

  /** Hints used this attempt. */
  hintsUsed = 0;

  /** Crosses out tiles for an Eliminate hint. Not an undo step: a paid hint can't be undone away. */
  hintMarks(cells: number[]): number[] {
    const changed = cells.filter((c) => this.isMarkable(c) && !this.marks[c]);
    for (const c of changed) { this.marks[c] = true; this.locked.add(c); }
    if (changed.length) this.hintsUsed++;
    return changed;
  }

  /** Counts a hint that only pointed at a tile. */
  hintPointed() { this.hintsUsed++; }

  /** Reveals a true alien for an Alien hint: clears any X on it, never costs a miss. */
  hintReveal(cell: number): boolean {
    if (!this.solution.has(cell) || this.found.has(cell) || this.over) return false;
    this.marks[cell] = false;
    this.found.add(cell);
    this.hintsUsed++;
    if (this.complete) this.finishedAt = this.now();
    return true;
  }

  /** A fresh attempt: no marks, nothing revealed, both counters at zero. The playtest miss log is kept. */
  restart() {
    this.marks.fill(false);
    this.locked.clear();
    this.found.clear();
    this.misses.clear();
    this.wrongMarks.clear();
    this.lastRefused = -1;
    this.undoStack = [];
    this.hintsUsed = 0;
    this.startedAt = this.now();
    this.finishedAt = null;
  }
}

/**
 * One finger's swipe, as one undo step. It marks or erases, decided by the tile it starts on (an X the player placed:
 * erase; anything else: mark), and keeps that action until the finger lifts. Revealed tiles and hint X's are never
 * touched.
 */
export class MarkStroke {
  private visited = new Set<number>();
  private cells: number[] = [];
  private to: boolean[] = [];
  private ended = false;

  constructor(private state: PuzzleState, startCell: number, readonly erase = false) {
    if (startCell >= 0) this.enter(startCell);
  }

  /** The finger crossed `cell` (call for every tile on the path, in order). */
  enter(cell: number) {
    if (this.ended || cell < 0 || this.visited.has(cell)) return;
    this.visited.add(cell);
    if (!this.state.isMarkable(cell)) return;
    const on = this.state.marks[cell];
    if (!this.erase && !on && this.state.refuseMark(cell)) return;
    if (this.erase ? on && !this.state.locked.has(cell) : !on) {
      this.state.setMark(cell, !this.erase);
      this.cells.push(cell); this.to.push(!this.erase);
    }
  }

  /** Lifts (or loses) the finger. Returns the cells the swipe changed. */
  end(): number[] {
    if (this.ended) return [];
    this.ended = true;
    this.state.commit({ cells: this.cells, to: this.to });
    return this.cells.slice();
  }
}
