// Inline lessons advance when the player does what the step asks, and the empty-group cue reads only the
// visible board.
import { describe, expect, it } from 'vitest';
import { lessonStep } from '../src/game/lesson';
import { PuzzleState } from '../src/game/state';
import { LEVELS } from '../src/puzzle/boards';
import { CAMPAIGN } from '../src/puzzle/campaign';

const cell = (n: number, r: number, c: number) => (r - 1) * n + (c - 1);

describe('level 1 regular board', () => {
  it('has one line that lets the player play (the walkthrough is in tests/guide.test.ts)', () => {
    const lv = LEVELS[0];
    expect(lv.lesson).toHaveLength(1);
    expect(lessonStep(lv, new PuzzleState(lv, () => 0), -1, 0)).toBe(0);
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

  it('waits for crystals a found alien rules out to be crossed out, and counts misses', () => {
    const s = new PuzzleState(lv, () => 0);
    s.reveal(at(1, 3)); // Red alien: rules out (1,2) by its row and (2,2) by touch, but neither has an X yet
    for (const r of [3, 4, 5]) s.toggleMark(at(r, 2)); // (5,2) is Magenta's alien, so that X is wrong
    s.reveal(at(6, 2)); // a miss (Yellow's alien is at row 6, column 4)
    expect(s.emptyGroups()).toEqual([]);
    s.toggleMark(at(1, 2));
    expect(s.emptyGroups()).toEqual([]);
    s.toggleMark(at(2, 2));
    expect(s.emptyGroups()).toContainEqual({ type: 'col', index: 1 });
  });

  it('does not flag a row whose only unmarked crystals are a found color (level 640, row 2)', () => {
    const lv640 = CAMPAIGN[639];
    const { n, colors } = lv640;
    const s = new PuzzleState(lv640, () => 0);
    const green = colors[cell(n, 2, 4)];
    s.reveal(lv640.creatures.find((c) => colors[c] === green)!);
    const row2 = Array.from({ length: n }, (_, k) => n + k);
    const greens = row2.filter((c) => colors[c] === green);
    expect(greens).toEqual([cell(n, 2, 4), cell(n, 2, 5)]);
    for (const c of row2) if (colors[c] !== green) s.toggleMark(c);
    expect(s.emptyGroups()).not.toContainEqual({ type: 'row', index: 1 });
    for (const c of greens) s.toggleMark(c);
    expect(s.emptyGroups()).toContainEqual({ type: 'row', index: 1 });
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
