import { describe, expect, it } from 'vitest';
import { PuzzleState } from '../src/game/state';
import { BOARDS } from '../src/puzzle/boards';
import { cellAt } from '../src/puzzle/rules';

const board = BOARDS[0];
const fresh = () => { let t = 0; const s = new PuzzleState(board, () => (t += 100)); return s; };
const empty = (s: PuzzleState) => { for (let c = 0; c < 81; c++) if (!board.creatures.includes(c) && !s.marks[c] && !s.isRevealed(c)) return c; throw new Error('none'); };

describe('marking', () => {
  it('a tap places an X and a second tap removes it', () => {
    const s = fresh();
    s.beginStroke(5).end();
    expect(s.marks[5]).toBe(true);
    s.beginStroke(5).end();
    expect(s.marks[5]).toBe(false);
  });

  it('a drag marks every crossed tile once and leaves existing Xs in place', () => {
    const s = fresh();
    s.beginStroke(2).end(); // existing X
    const st = s.beginStroke(0);
    for (const c of [1, 2, 3, 2, 1, 4]) st.enter(c);
    const changed = st.end();
    expect([0, 1, 2, 3, 4].map((c) => s.marks[c])).toEqual([true, true, true, true, true]);
    expect(changed.sort()).toEqual([0, 1, 3, 4]);
  });

  it('a drag that starts on an X keeps that X', () => {
    const s = fresh();
    s.beginStroke(10).end();
    const st = s.beginStroke(10);
    st.enter(11); st.enter(12);
    st.end();
    expect([10, 11, 12].map((c) => s.marks[c])).toEqual([true, true, true]);
  });

  it('a cancelled touch never erases', () => {
    const s = fresh();
    s.beginStroke(7).end();
    s.beginStroke(7).cancel();
    expect(s.marks[7]).toBe(true);
  });

  it('undo reverts a whole drag in one step, then the tap before it', () => {
    const s = fresh();
    s.beginStroke(40).end();
    const st = s.beginStroke(0); [1, 2, 3].forEach((c) => st.enter(c)); st.end();
    s.undo();
    expect([0, 1, 2, 3].some((c) => s.marks[c])).toBe(false);
    expect(s.marks[40]).toBe(true);
    s.undo();
    expect(s.marks[40]).toBe(false);
    expect(s.canUndo).toBe(false);
  });

  it('undo of an erase brings the X back', () => {
    const s = fresh();
    s.beginStroke(9).end();
    s.beginStroke(9).end();
    s.undo();
    expect(s.marks[9]).toBe(true);
  });
});

describe('revealing', () => {
  it('needs Reveal armed, refuses marked tiles and stays armed after a refusal', () => {
    const s = fresh();
    const c = board.creatures[0];
    expect(s.reveal(c)).toBe('blocked');
    s.beginStroke(c).end();
    s.armReveal();
    expect(s.reveal(c)).toBe('blocked');
    expect(s.mode).toBe('reveal');
  });

  it('a correct reveal finds the creature and returns to Mark mode', () => {
    const s = fresh();
    s.armReveal();
    expect(s.reveal(board.creatures[0])).toBe('found');
    expect(s.foundCount).toBe(1);
    expect(s.mode).toBe('mark');
  });

  it('a wrong reveal keeps progress, crosses the tile out, logs the miss and returns to Mark mode', () => {
    const s = fresh();
    s.armReveal(); s.reveal(board.creatures[0]);
    s.beginStroke(empty(s)).end();
    const miss = empty(s);
    s.armReveal();
    expect(s.reveal(miss)).toBe('empty');
    expect(s.mode).toBe('mark');
    expect(s.foundCount).toBe(1);
    expect(s.marks[miss]).toBe(true);
    expect(s.missLog).toHaveLength(1);
    expect(s.missLog[0]).toMatchObject({ cell: miss, found: 1, armedFor: 100 });
    // The revealed-empty X cannot be toggled off.
    s.beginStroke(miss).end();
    expect(s.marks[miss]).toBe(true);
  });

  it('finding all nine completes the board; restart restores the start', () => {
    const s = fresh();
    s.beginStroke(cellAt(0, 0)).end();
    for (const c of board.creatures) { s.armReveal(); expect(s.reveal(c)).toBe('found'); }
    expect(s.complete).toBe(true);
    expect(s.finishedAt).not.toBeNull();
    s.restart();
    expect(s.foundCount).toBe(0);
    expect(s.marks.some(Boolean)).toBe(false);
    expect(s.canUndo).toBe(false);
  });
});
