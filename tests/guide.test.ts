// The level 1 first-time guide: stages follow what the player does, only move forward, and point at the right squares.
import { describe, expect, it } from 'vitest';
import { GREEN_ALIEN, GUIDE_LEVEL_ID, GUIDE_TEXT, RED_ALIEN, guideStage, stageCells, stageTodo, type GuideStage } from '../src/game/guide';
import { PuzzleState } from '../src/game/state';
import { LEVELS } from '../src/puzzle/boards';
import { COLORS } from '../src/puzzle/rules';

const lv = LEVELS[0];
const at = (r: number, c: number) => (r - 1) * 6 + (c - 1);
const fresh = () => new PuzzleState(lv, () => 0);

describe('level 1 guide', () => {
  it('is on First Light, and Red has exactly one crystal there', () => {
    expect(lv.id).toBe(GUIDE_LEVEL_ID);
    expect(RED_ALIEN).toBe(at(1, 3));
    expect(GREEN_ALIEN).toBe(at(2, 5));
    expect(lv.creatures).toContain(RED_ALIEN);
    expect(lv.creatures).toContain(GREEN_ALIEN);
    expect(COLORS[lv.colors[RED_ALIEN]].name).toBe('Red');
    expect(COLORS[lv.colors[GREEN_ALIEN]].name).toBe('Green');
    expect(lv.colors.filter((c) => c === lv.colors[RED_ALIEN])).toHaveLength(1);
  });

  it('words each step after what is ringed, one action at a time', () => {
    expect(GUIDE_TEXT.row).toBe('Swipe across the highlighted row to cross it out.');
    expect(GUIDE_TEXT.col).toBe('Swipe down the highlighted column to cross it out.');
    expect(GUIDE_TEXT.touch).toBe('Cross out the highlighted neighbors. Diagonals count too.');
    expect(GUIDE_TEXT.free).toBe('Find another color with just one open crystal.');
  });

  it('after Green, gray is the next color with one open crystal', () => {
    const s = fresh();
    s.reveal(RED_ALIEN);
    for (const st of ['row', 'col', 'touch'] as const) for (const c of stageTodo(st, s)) s.toggleMark(c);
    s.reveal(GREEN_ALIEN);
    for (const c of stageTodo('greenClear', s)) s.toggleMark(c);
    expect(guideStage(s, 'red')).toBe('free');
    const gray = lv.colors.map((c, i) => (COLORS[c].name === 'White' && !s.marks[i] && !s.isRevealed(i) ? i : -1)).filter((i) => i >= 0);
    expect(gray).toEqual([at(3, 1)]);
    expect(lv.creatures).toContain(at(3, 1));
  });

  it('walks red, row, column, touching, green, green cleanup, then hands over', () => {
    const s = fresh();
    let st: GuideStage = guideStage(s);
    expect(st).toBe('red');
    s.reveal(RED_ALIEN);
    st = guideStage(s, st);
    expect(st).toBe('row');
    expect(stageTodo('row', s)).toEqual([at(1, 1), at(1, 2), at(1, 4), at(1, 5), at(1, 6)]);
    // One swipe across the row (one undo step).
    const stroke = s.beginStroke(at(1, 1), false);
    for (let c = 2; c <= 6; c++) stroke.enter(at(1, c));
    stroke.end();
    st = guideStage(s, st);
    expect(st).toBe('col');
    for (let r = 2; r <= 6; r++) s.toggleMark(at(r, 3));
    st = guideStage(s, st);
    expect(st).toBe('touch');
    // Touching includes the diagonals.
    expect(stageCells('touch', s)).toEqual([at(1, 2), at(1, 4), at(2, 2), at(2, 3), at(2, 4)]);
    expect(stageTodo('touch', s)).toEqual([at(2, 2), at(2, 4)]);
    s.toggleMark(at(2, 2)); s.toggleMark(at(2, 4));
    st = guideStage(s, st);
    expect(st).toBe('green');
    // Exactly one green crystal is still open, and it's Green's alien.
    const greens = lv.colors.map((c, i) => (c === lv.colors[GREEN_ALIEN] && !s.marks[i] ? i : -1)).filter((i) => i >= 0);
    expect(greens).toEqual([GREEN_ALIEN]);
    s.reveal(GREEN_ALIEN);
    st = guideStage(s, st);
    expect(st).toBe('greenClear');
    for (const c of stageTodo('greenClear', s)) s.toggleMark(c);
    expect(guideStage(s, st)).toBe('free');
  });

  it('skips a marking step the player already did, and never goes back on Undo', () => {
    const s = fresh();
    s.reveal(RED_ALIEN);
    for (let r = 2; r <= 6; r++) s.toggleMark(at(r, 3)); // column first
    let st = guideStage(s, 'row');
    expect(st).toBe('row'); // the row is still open
    for (const c of [1, 2, 4, 5, 6]) s.toggleMark(at(1, c));
    st = guideStage(s, st);
    expect(st).toBe('touch'); // column already done
    s.undo();
    expect(guideStage(s, st)).toBe('touch');
  });

  it('jumps ahead when the player finds Green early, or a third alien', () => {
    const s = fresh();
    s.reveal(RED_ALIEN);
    s.reveal(GREEN_ALIEN);
    expect(guideStage(s, 'row')).toBe('greenClear');
    const t = fresh();
    for (const c of lv.creatures.slice(0, 3)) t.reveal(c);
    expect(guideStage(t, 'red')).toBe('free');
  });
});
