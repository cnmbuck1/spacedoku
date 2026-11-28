import { describe, expect, it } from 'vitest';
import { MAX_MISSES, PuzzleState } from '../src/game/state';
import { BOARDS } from '../src/puzzle/boards';

const board = BOARDS[0];
const fresh = () => { let t = 0; return new PuzzleState(board, () => (t += 100)); };
const empties = board.colors.map((_, i) => i).filter((c) => !board.creatures.includes(c));

describe('marking', () => {
  it('toggleMark adds and clears an X, each as its own undo step', () => {
    const s = fresh();
    s.toggleMark(5); expect(s.marks[5]).toBe(true);
    s.toggleMark(5); expect(s.marks[5]).toBe(false);
    s.undo(); expect(s.marks[5]).toBe(true);
    s.undo(); expect(s.marks[5]).toBe(false);
  });

  it('a drag marks every crossed tile once, keeps existing Xs and is one undo step', () => {
    const s = fresh();
    s.toggleMark(2);
    const st = s.beginStroke(0);
    for (const c of [1, 2, 3, 2, 1, 4]) st.enter(c);
    expect(st.end().sort()).toEqual([0, 1, 3, 4]);
    expect([0, 1, 2, 3, 4].every((c) => s.marks[c])).toBe(true);
    s.undo();
    expect([0, 1, 3, 4].some((c) => s.marks[c])).toBe(false);
    expect(s.marks[2]).toBe(true);
  });
});

describe('revealing', () => {
  it('a correct reveal counts once; repeated reveals leave both counters alone', () => {
    const s = fresh();
    const c = board.creatures[0];
    expect(s.reveal(c)).toBe('found');
    expect(s.reveal(c)).toBe('ignored');
    expect([s.foundCount, s.missCount]).toEqual([1, 0]);
  });

  it('a marked tile cannot be revealed', () => {
    const s = fresh();
    s.toggleMark(board.creatures[0]);
    expect(s.reveal(board.creatures[0])).toBe('ignored');
  });

  it('a miss stays visible, cannot be marked or undone, and repeated reveals change nothing', () => {
    const s = fresh();
    s.toggleMark(empties[5]);
    expect(s.reveal(empties[0], 150)).toBe('empty');
    expect(s.reveal(empties[0])).toBe('ignored');
    expect(s.missCount).toBe(1);
    expect(s.misses.has(empties[0])).toBe(true);
    expect(s.toggleMark(empties[0])).toBe(false);
    s.undo(); s.undo();
    expect(s.missCount).toBe(1);
    expect(s.missLog[0]).toMatchObject({ cell: empties[0], gap: 150, found: 0 });
  });

  it('two misses let play continue; the third ends the attempt', () => {
    const s = fresh();
    s.reveal(empties[0]); s.reveal(empties[1]);
    expect(s.over).toBe(false);
    expect(s.reveal(board.creatures[0])).toBe('found');
    expect(s.reveal(empties[2])).toBe('empty');
    expect(s.missCount).toBe(MAX_MISSES);
    expect(s.failed && s.over).toBe(true);
    expect(s.reveal(board.creatures[1])).toBe('ignored');
    expect(s.toggleMark(empties[3])).toBe(false);
    expect(s.canUndo).toBe(false);
  });

  it('finding all nine completes the board; restart is a fresh attempt with both counters at zero', () => {
    const s = fresh();
    s.toggleMark(empties[0]);
    s.reveal(empties[1]);
    for (const c of board.creatures) expect(s.reveal(c)).toBe('found');
    expect(s.complete).toBe(true);
    s.restart();
    expect([s.foundCount, s.missCount]).toEqual([0, 0]);
    expect(s.marks.some(Boolean)).toBe(false);
    expect(s.canUndo).toBe(false);
    expect(s.missLog).toHaveLength(1); // the playtest record is kept
  });
});
