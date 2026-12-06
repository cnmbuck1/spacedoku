import { describe, expect, it } from 'vitest';
import { Streak, isMilestone } from '../src/game/streak';
import { MAX_MISSES, PuzzleState } from '../src/game/state';
import { LEVELS } from '../src/puzzle/boards';

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };

describe('win streak', () => {
  it('counts wins in a row, keeps the best, and saves both', () => {
    const store = mem();
    const s = new Streak(store);
    expect(s.win()).toEqual({ count: 1, newBest: false });
    expect(s.win()).toEqual({ count: 2, newBest: true });
    s.lose(); s.settle();
    expect(s.count).toBe(0);
    expect(s.win()).toEqual({ count: 1, newBest: false });
    const again = new Streak(store);
    expect([again.count, again.best]).toEqual([1, 2]);
  });

  it('a loss saves the streak as broken at once, but a video can still restore it', () => {
    const store = mem();
    const s = new Streak(store);
    s.win(); s.win(); s.win();
    s.lose();
    expect(new Streak(store).count).toBe(0); // quitting now can't dodge the loss
    expect(s.atRisk).toBe(3);
    expect(s.restore()).toBe(true);
    expect(s.count).toBe(3);
    expect(new Streak(store).count).toBe(3);
    expect(s.restore()).toBe(false);
  });

  it('moving on without the video ends the streak for good', () => {
    const s = new Streak(mem());
    s.win(); s.win(); s.lose(); s.settle();
    expect(s.restore()).toBe(false);
    expect(s.count).toBe(0);
  });

  it('nothing to save when the streak was already 0', () => {
    const s = new Streak(mem());
    s.lose();
    expect(s.atRisk).toBe(0);
  });

  it('milestones at 3, 5, then every 5 from 10', () => {
    expect([1, 2, 3, 4, 5, 6, 10, 12, 15, 20].filter(isMilestone)).toEqual([3, 5, 10, 15, 20]);
  });
});

describe('continue after running out of misses', () => {
  const board = LEVELS[0];
  const empties = Array.from({ length: board.n * board.n }, (_, i) => i).filter((c) => !board.creatures.includes(c));

  it('allows one more miss and keeps every reveal', () => {
    const s = new PuzzleState(board, () => 0);
    expect(s.continueAfterFail()).toBe(false); // only after a fail
    s.reveal(board.creatures[0]);
    for (let i = 0; i < MAX_MISSES; i++) s.reveal(empties[i]);
    expect(s.failed).toBe(true);
    expect(s.continueAfterFail()).toBe(true);
    expect([s.over, s.maxMisses, s.missCount, s.foundCount]).toEqual([false, MAX_MISSES + 1, MAX_MISSES, 1]);
    expect(s.reveal(board.creatures[1])).toBe('found');
    expect(s.reveal(empties[MAX_MISSES])).toBe('empty');
    expect(s.failed).toBe(true);
  });
});
