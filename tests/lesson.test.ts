// Inline lessons advance when the player does what the step asks, and the empty-group cue reads only the
// visible board.
import { describe, expect, it } from 'vitest';
import { lessonStep } from '../src/game/lesson';
import { PuzzleState } from '../src/game/state';
import { LEVELS } from '../src/puzzle/boards';

const cell = (n: number, r: number, c: number) => (r - 1) * n + (c - 1);

describe('level 1 lesson', () => {
  const lv = LEVELS[0];
  const at = (r: number, c: number) => cell(6, r, c);

  it('walks reveal, cross out (row, column and neighbours), reveal, cross out, then lets go', () => {
    const s = new PuzzleState(lv, () => 0);
    let step = lessonStep(lv, s, -1, 0);
    expect(step).toBe(0);
    s.reveal(at(1, 3));
    step = lessonStep(lv, s, -1, step);
    expect(step).toBe(1);
    for (const c of [1, 2, 4, 5, 6]) s.toggleMark(at(1, c));
    for (let r = 2; r <= 6; r++) s.toggleMark(at(r, 3));
    expect(lessonStep(lv, s, -1, step)).toBe(1); // the neighbours in row 2 are still open
    s.toggleMark(at(2, 2)); s.toggleMark(at(2, 4));
    step = lessonStep(lv, s, -1, step);
    expect(step).toBe(2);
    s.reveal(at(2, 5));
    step = lessonStep(lv, s, -1, step);
    expect(step).toBe(3);
    expect(lv.lesson[step].text).toMatch(/neighbou|touching/);
  });

  it('skips a step the player has already passed, and never goes back on Undo', () => {
    const s = new PuzzleState(lv, () => 0);
    s.reveal(at(1, 3));
    s.reveal(at(2, 5)); // found Green without crossing out first
    const step = lessonStep(lv, s, -1, 0);
    expect(step).toBe(3);
    s.undo();
    expect(lessonStep(lv, s, -1, step)).toBe(3);
  });
});

describe('level 2 lesson', () => {
  it('asks for the Yellow swatch, then for column 1 to be crossed out', () => {
    const lv = LEVELS[1];
    const s = new PuzzleState(lv, () => 0);
    expect(lessonStep(lv, s, -1, 0)).toBe(0);
    expect(lessonStep(lv, s, 5, 0)).toBe(0); // Blue is not Yellow
    const step = lessonStep(lv, s, 2, 0);
    expect(step).toBe(1);
    for (const r of [4, 5, 6]) s.toggleMark(cell(6, r, 1));
    expect(lessonStep(lv, s, -1, step)).toBe(2);
  });
});

describe('empty-group cue', () => {
  const lv = LEVELS[0]; // 6×6
  const at = (r: number, c: number) => cell(6, r, c);

  it('flags a row once every crystal in it is crossed out, and clears when one comes back', () => {
    const s = new PuzzleState(lv, () => 0);
    for (let c = 1; c <= 5; c++) s.toggleMark(at(4, c));
    expect(s.emptyGroups()).toEqual([]);
    s.toggleMark(at(4, 6));
    expect(s.emptyGroups()).toContainEqual({ type: 'row', index: 3 });
    s.undo();
    expect(s.emptyGroups()).toEqual([]);
  });

  it('counts crystals ruled out by a found alien (its lines and neighbours) and by misses', () => {
    const s = new PuzzleState(lv, () => 0);
    s.reveal(at(1, 3)); // Red alien: row 1, column 3 and the neighbours (2,2), (2,3), (2,4) are taken
    // Column 2: row 1 taken (row), row 2 taken (touches). Cross out rows 3 and 4; row 5 is a miss? No: Magenta's
    // alien is at row 5, column 2. Use a miss at row 6, column 2 and marks on rows 3-5 (a wrong mark at row 5).
    for (const r of [3, 4, 5]) s.toggleMark(at(r, 2));
    expect(s.emptyGroups()).toEqual([]);
    s.reveal(at(6, 2)); // a miss (Yellow's alien is at row 6, column 4)
    expect(s.emptyGroups()).toContainEqual({ type: 'col', index: 1 });
  });

  it('never flags a solved group, and a correct solve never raises a warning', () => {
    const s = new PuzzleState(lv, () => 0);
    for (const c of lv.creatures) {
      s.reveal(c);
      expect(s.emptyGroups()).toEqual([]);
    }
  });

  it('flags a color whose every crystal is crossed out', () => {
    const s = new PuzzleState(lv, () => 0);
    s.toggleMark(at(1, 3)); // the only Red crystal
    expect(s.emptyGroups()).toContainEqual({ type: 'color', index: 0 });
  });
});
