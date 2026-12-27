// The Build 02 gesture rules, driven with a fake clock at realistic solving speeds.
import { beforeEach, describe, expect, it } from 'vitest';
import { BoardGestures, DOUBLE_TAP_MS, GUARDED_DOUBLE_TAP_MS } from '../src/game/gesture';
import { PuzzleState } from '../src/game/state';
import { BOARDS } from '../src/puzzle/boards';

const board = BOARDS[0];
const creature = board.creatures[0]; // row 1, column 3 (the single Red crystal of level 1)
const empty = 0; // row 1, column 1: no creature

let now = 0;
let timers: { at: number; fn: () => void; id: number }[] = [];
let state: PuzzleState;
let g: BoardGestures;
let log: string[];

/** Advance the fake clock, firing due timers. */
function wait(ms: number) {
  const end = now + ms;
  for (;;) {
    timers.sort((a, b) => a.at - b.at);
    const t = timers[0];
    if (!t || t.at > end) break;
    timers.shift(); now = t.at; t.fn();
  }
  now = end;
}
/** A tap: finger down, held `hold` ms, lifted on the same tile. */
function tap(cell: number, hold = 70) { g.down(cell); wait(hold); g.up(cell); }
/** A drag along `cells`, `step` ms per tile. */
function drag(cells: number[], step = 25) { g.down(cells[0]); for (const c of cells.slice(1)) { wait(step); g.enter(c); } wait(step); g.up(cells[cells.length - 1]); }

beforeEach(() => {
  now = 0; timers = []; log = [];
  state = new PuzzleState(board, () => now);
  let id = 0;
  g = new BoardGestures(() => state, {
    mark: (c, on) => log.push(`mark ${c} ${on}`),
    reveal: (c, r) => log.push(`reveal ${c} ${r}`),
    doubleClear: (c) => log.push(`clear ${c}`),
    tapTwice: (c) => log.push(`twice ${c}`),
    pending: () => {},
    schedule: (fn, ms) => { const t = { at: now + ms, fn, id: ++id }; timers.push(t); return t.id; },
    cancel: (h) => { timers = timers.filter((t) => t.id !== h); },
    now: () => now,
  });
});

const spent = () => state.missCount + state.foundCount;

describe('marking stays fast and never reveals', () => {
  it('a single tap adds an X once the double-tap window passes; a second tap later clears it', () => {
    tap(10); wait(DOUBLE_TAP_MS + 10);
    expect(state.marks[10]).toBe(true);
    wait(300); tap(10); wait(DOUBLE_TAP_MS + 10);
    expect(state.marks[10]).toBe(false);
    expect(spent()).toBe(0);
  });

  it('rapid taps on neighbouring tiles are independent marks, committed at once', () => {
    for (const c of [10, 11, 12, 13, 14]) { tap(c, 50); wait(60); }
    wait(DOUBLE_TAP_MS);
    expect([10, 11, 12, 13, 14].every((c) => state.marks[c])).toBe(true);
    expect(spent()).toBe(0);
  });

  it('unmark then re-mark the same tile at normal pace spends nothing', () => {
    tap(20); wait(DOUBLE_TAP_MS + 10);          // mark (player sees the X)
    wait(350); tap(20); wait(DOUBLE_TAP_MS + 10); // unmark
    wait(350); tap(20); wait(DOUBLE_TAP_MS + 10); // re-mark
    expect(state.marks[20]).toBe(true);
    expect(spent()).toBe(0);
  });

  it('a drag across the board marks every tile and spends nothing', () => {
    drag([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    expect(state.marks.slice(0, 9).every(Boolean)).toBe(true);
    expect(spent()).toBe(0);
  });

  it('a tap straight after a drag does not inherit the drag', () => {
    drag([18, 19, 20]);
    wait(40); tap(20); wait(40); tap(20); // double-tap on a tile the drag just marked
    expect(state.marks[20]).toBe(false);  // cleared once, as a marked-tile double-tap
    expect(spent()).toBe(0);
  });

  it('a tap then a drag starting on the same tile commits the tap and reveals nothing', () => {
    tap(30); wait(60);
    g.down(30); wait(20); g.enter(31); wait(20); g.up(31);
    expect(state.marks[30] && state.marks[31]).toBe(true);
    expect(spent()).toBe(0);
  });

  it('a cancelled touch clears a pending double-tap', () => {
    tap(40); wait(50); g.down(40); g.cancel(); wait(50); tap(40); wait(DOUBLE_TAP_MS + 10);
    expect(spent()).toBe(0);
  });

  it('there is no intermediate X during a double-tap', () => {
    tap(empty); wait(90);
    expect(state.marks[empty]).toBe(false);
    tap(empty);
    expect(log.filter((l) => l.startsWith('mark'))).toEqual([]);
  });
});

describe('double-tap reveals', () => {
  it('a double-tap on an unmarked correct tile finds it once', () => {
    tap(creature); wait(100); tap(creature);
    expect(log).toEqual([`reveal ${creature} found`]);
    expect([state.foundCount, state.missCount]).toEqual([1, 0]);
    wait(DOUBLE_TAP_MS * 2);
    expect(state.marks[creature]).toBe(false);
  });

  it('a double-tap on an unmarked empty tile spends exactly one miss', () => {
    tap(empty); wait(100); tap(empty);
    expect(log).toEqual([`reveal ${empty} empty`]);
    expect([state.foundCount, state.missCount]).toEqual([0, 1]);
  });

  it('a double-tap on a marked tile clears the X once and spends no miss', () => {
    tap(empty); wait(DOUBLE_TAP_MS + 10);
    tap(empty); wait(100); tap(empty);
    expect(state.marks[empty]).toBe(false);
    expect(log).toEqual([`mark ${empty} true`, `clear ${empty}`]);
    expect(state.missCount).toBe(0);
  });

  it('repeated taps and double-taps on revealed tiles change nothing', () => {
    tap(creature); wait(100); tap(creature);
    tap(empty); wait(100); tap(empty);
    wait(500);
    for (let i = 0; i < 3; i++) { tap(creature); wait(80); tap(empty); wait(80); }
    tap(creature); wait(80); tap(creature); wait(80); tap(empty); wait(80); tap(empty);
    wait(DOUBLE_TAP_MS * 2);
    expect([state.foundCount, state.missCount]).toEqual([1, 1]);
    expect(state.marks[creature] || state.marks[empty]).toBe(false);
  });

  it('a slow second tap is a new single tap, not a reveal', () => {
    tap(empty); wait(DOUBLE_TAP_MS + 40); tap(empty); wait(DOUBLE_TAP_MS + 10);
    expect(spent()).toBe(0);
    expect(state.marks[empty]).toBe(false); // marked, then unmarked
  });

  it('three misses end the attempt; further gestures do nothing', () => {
    const empties = [0, 1, 6];
    for (const c of empties) { tap(c); wait(90); tap(c); wait(400); }
    expect(state.failed).toBe(true);
    tap(creature); wait(90); tap(creature); tap(20); wait(DOUBLE_TAP_MS + 10);
    expect([state.foundCount, state.missCount]).toEqual([0, 3]);
    expect(state.marks[20]).toBe(false);
  });
});

describe('swipe to unmark (Chris, 2026-12-07)', () => {
  it('a swipe that starts on an X erases, fixed to the end, and one Undo restores it', () => {
    drag([6, 7, 8, 9, 10, 11]);
    expect([6, 7, 8, 9, 10, 11].every((c) => state.marks[c])).toBe(true);
    // Back over a subset, crossing an open tile (12) on the way: erase only, never mark.
    drag([10, 9, 8, 12]);
    expect([6, 7, 11].every((c) => state.marks[c])).toBe(true);
    expect([8, 9, 10, 12].some((c) => state.marks[c])).toBe(false);
    state.undo();
    expect([6, 7, 8, 9, 10, 11].every((c) => state.marks[c])).toBe(true);
    expect(state.marks[12]).toBe(false);
  });

  it('a swipe that starts on an open tile marks, passing over X\'s without clearing them', () => {
    tap(8); wait(DOUBLE_TAP_MS + 10);
    drag([7, 8, 9]);
    expect([7, 8, 9].every((c) => state.marks[c])).toBe(true);
  });

  it('erasing leaves revealed aliens and hint X\'s alone', () => {
    state.hintMarks([13]);
    drag([12, 13, 14]); // marks 12 and 14; 13 already a hint X
    drag([12, 13, 14]); // starts on the player's X: erase
    expect(state.marks[12]).toBe(false);
    expect(state.marks[13]).toBe(true);
    expect(state.marks[14]).toBe(false);
  });

  it('a swipe started on a hint X marks, never erases', () => {
    state.hintMarks([13]);
    drag([13, 14]);
    expect(state.marks[14]).toBe(true);
  });

  it('on a heavily marked 9×9, one Undo restores every mark a single swipe erased (Chris, 2026-12-07)', () => {
    const nine = BOARDS.find((b) => b.n === 9)!;
    state = new PuzzleState(nine, () => now);
    const N = 9;
    // Mark every non-alien tile in rows 1–6 with row swipes: ~45 X's, a partly solved board.
    for (let r = 0; r < 6; r++) {
      const row = Array.from({ length: N }, (_, c) => r * N + c).filter((k) => !nine.creatures.includes(k));
      drag(row);
    }
    const before = state.marks.slice();
    const marked = before.filter(Boolean).length;
    expect(marked).toBeGreaterThan(40);
    // One long zig-zag swipe back across three rows, starting on an X: erase only.
    const path = [0, 1, 2, 3, 4, 5, 6, 7, 8, 17, 16, 15, 14, 13, 12, 11, 10, 9, 18, 19, 20, 21, 22, 23, 24, 25, 26]
      .filter((k) => before[k]);
    drag(path);
    expect(path.every((k) => !state.marks[k])).toBe(true);
    expect(state.marks.filter(Boolean).length).toBe(marked - path.length);
    state.undo();
    expect(state.marks).toEqual(before);
  });

  it('a tap then a swipe from the same tile acts on the tile as it was before the tap', () => {
    tap(20); wait(DOUBLE_TAP_MS + 10); // 20 has an X
    tap(20); wait(100);                 // a tap to clear it is pending...
    drag([20, 21]);                     // ...but the finger swipes instead: erase from an X
    expect(state.marks[20]).toBe(false);
    state.undo();
    expect(state.marks[20]).toBe(true);
  });
});

describe('the second tap of a double-tap (Chris, 2026-12-16: a Crosses first double-tap was scored as a wrong X)', () => {
  it('holding the second tap past the window still makes a double-tap, not two taps', () => {
    tap(empty); wait(DOUBLE_TAP_MS - 30); tap(empty, 120);
    wait(1000);
    expect(log).toEqual([`reveal ${empty} empty`]);
  });

  it('on a twist board, a double-tap a little slower than usual still brings out the alien, with no miss', () => {
    state = new PuzzleState(board, () => now, 'crosses');
    tap(creature); wait(DOUBLE_TAP_MS + 80); tap(creature);
    wait(1000);
    expect(log).toEqual([`reveal ${creature} found`]);
    expect(state.missCount).toBe(0);
  });

  it('normal boards keep the quick window', () => {
    tap(empty); wait(DOUBLE_TAP_MS + 80); tap(empty);
    wait(1000);
    expect(log).toEqual([`mark ${empty} true`, `mark ${empty} false`]);
  });
});

describe('the level 1 guide\'s aliens (guarded)', () => {
  beforeEach(() => { state.guarded.add(creature); });

  it('a single tap leaves no X, so the double-tap that follows opens the tile', () => {
    tap(creature); wait(GUARDED_DOUBLE_TAP_MS + 10);
    expect(state.marks[creature]).toBe(false);
    expect(log).toEqual([`twice ${creature}`]);
    tap(creature); wait(120); tap(creature);
    expect(log.at(-1)).toBe(`reveal ${creature} found`);
  });

  it('a slow double-tap still opens it', () => {
    tap(creature); wait(500); tap(creature);
    expect(log).toEqual([`reveal ${creature} found`]);
  });

  it('a swipe across it leaves it unmarked', () => {
    drag([0, 1, 2, 3]);
    expect(state.marks.map((m, i) => (m ? i : -1)).filter((i) => i >= 0)).toEqual([0, 1, 3]);
  });
});
