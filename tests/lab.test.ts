import { describe, expect, it } from 'vitest';
import { alienHint } from '../src/game/hints';
import { PuzzleState } from '../src/game/state';
import { solveDark } from '../src/lab/dark';
import { LAB_TWISTS, SLOTS, labLevel, type LabTwist } from '../src/lab/samples';
import { CAMPAIGN } from '../src/puzzle/campaign';
import { DAILY_POOL } from '../src/puzzle/daily';
import { colorsOf } from '../src/puzzle/rules';
import { solutionCells, solve } from '../src/puzzle/solver';

const play = (t: LabTwist, slot = 0) => { const l = labLevel(t, slot); return { l, st: new PuzzleState(l, () => 0, t, l.lab.setup) }; };
const empty = (l: { creatures: number[] }) => l.creatures.includes(0) ? 1 : 0;

describe('challenge samples', () => {
  it('use valid boards that no level or Daily uses', () => {
    const used = new Set([...CAMPAIGN, ...DAILY_POOL].map((l) => l.id));
    for (const t of LAB_TWISTS) for (let k = 0; k < SLOTS; k++) {
      const l = labLevel(t, k);
      const { count, solutions } = solve(l.colors);
      expect(count).toBe(1);
      expect(solutionCells(solutions[0])).toEqual(l.creatures);
      expect(used.has(l.id.replace(`lab-${t}-`, ''))).toBe(false);
    }
  });

  it('No crosses: X marks do nothing, reveals work', () => {
    const { l, st } = play('nocross');
    expect(st.toggleMark(empty(l))).toBe(false);
    st.beginStroke(0).end();
    expect(st.marks.some(Boolean)).toBe(false);
    expect(st.reveal(l.creatures[0])).toBe('found');
    expect(st.reveal(empty(l))).toBe('empty');
    expect(st.maxMisses).toBe(3);
  });

  it('Lights out: every board can be finished from what is lit, with no guessing', () => {
    for (let k = 0; k < SLOTS; k++) {
      const { l, st } = play('dark', k);
      const r = solveDark(l.colors, l.lab.setup.lamps!);
      expect(r.solved).toBe(true);
      expect([...r.placed].sort((a, b) => a - b)).toEqual(l.creatures);
      expect(st.lit!.size / l.colors.length).toBeLessThan(0.55);
      for (const c of r.placed) {
        const before = st.lit!.size;
        expect(st.reveal(c)).toBe('found');
        expect(st.lit!.size).toBeGreaterThanOrEqual(before);
      }
      expect(st.lit!.size).toBe(l.colors.length);
    }
  });

  it('In order: only the named color opens, and another color costs nothing', () => {
    for (let k = 0; k < SLOTS; k++) {
      const { l, st } = play('order', k);
      const order = l.lab.setup.order!;
      expect([...order].sort((a, b) => a - b)).toEqual(colorsOf(l.colors));
      const alienOf = (color: number) => l.creatures.find((c) => l.colors[c] === color)!;
      expect(st.reveal(alienOf(order[1]))).toBe('later');
      expect(st.missCount).toBe(0);
      expect(alienHint(st)).toBe(alienOf(order[0]));
      for (const color of order) { expect(st.nextColor).toBe(color); expect(st.reveal(alienOf(color))).toBe('found'); }
      expect(st.complete).toBe(true);
    }
  });

  it('One life: the first miss ends the attempt, a wrong X does not', () => {
    const { l, st } = play('onelife');
    expect(st.toggleMark(l.creatures[0])).toBe(true);
    expect(st.failed).toBe(false);
    st.reveal(empty(l));
    expect(st.failed).toBe(true);
  });
});
