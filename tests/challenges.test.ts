// The 1.4.0 challenges (Chris, 2026-12-28): No crosses, Lights out, and what a win pays.
import { describe, expect, it } from 'vitest';
import { ChallengeRewards, missedNote, winsChallenge } from '../src/game/challenges';
import { planetForLevel, planetRange } from '../src/game/planets';
import { StarBook } from '../src/game/stars';
import { PuzzleState } from '../src/game/state';
import { weekendLevel } from '../src/game/weekend';
import { CAMPAIGN } from '../src/puzzle/campaign';
import { dailyLevel, dayOf } from '../src/puzzle/daily';
import { knownFrom, solveDark } from '../src/puzzle/dark';

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };

describe('No crosses', () => {
  const level = CAMPAIGN.find((l) => l.challenge === 'nocross')!;
  it('takes no X marks; reveals and misses work as usual', () => {
    const st = new PuzzleState(level, () => 0, 'nocross');
    const empty = level.colors.findIndex((_, c) => !level.creatures.includes(c));
    expect(st.toggleMark(empty)).toBe(false);
    const stroke = st.beginStroke(empty); stroke.enter(empty + 1);
    expect(stroke.end()).toEqual([]);
    expect(st.marks.some(Boolean)).toBe(false);
    expect(st.missCount).toBe(0);
    expect(st.reveal(empty)).toBe('empty');
    for (const c of level.creatures) expect(st.reveal(c)).toBe('found');
    expect(st.complete).toBe(true);
  });
});

describe('Lights out', () => {
  const saturday = dayOf(2026, 12, 26), wednesday = dayOf(2026, 12, 30);
  const boards = [
    ...CAMPAIGN.filter((l) => l.challenge === 'dark'),
    ...Array.from({ length: 110 }, (_, w) => weekendLevel(saturday + 7 * w, 1)).filter((l) => l.weekend.twist === 'dark'),
    ...Array.from({ length: 220 }, (_, w) => dailyLevel(wednesday + 7 * w)).filter((l) => l.daily.twist === 'dark'),
  ];

  it('every board can be finished from its starting light with no guessing', () => {
    expect(boards.length).toBeGreaterThan(60);
    for (const l of boards) {
      expect(l.lamps?.length, l.id).toBeGreaterThan(0);
      const r = solveDark(l.colors, l.lamps!);
      expect(r.solved, l.id).toBe(true);
      expect([...r.placed].sort((a, b) => a - b), l.id).toEqual([...l.creatures].sort((a, b) => a - b));
    }
  }, 60000);

  it('starts with part of the board dark, shows only what is lit, and is fully lit at the end', () => {
    for (const l of boards.slice(0, 18)) {
      const st = new PuzzleState(l, () => 0, 'dark', l.lamps);
      const share = st.lit!.size / l.colors.length;
      expect(share, l.id).toBeGreaterThanOrEqual(0.3);
      expect(share, l.id).toBeLessThanOrEqual(0.75);
      const start = [...st.lit!];
      // The colors a player can tell in the dark are only those of crystals right next to a lit one of that color.
      for (const c of knownFrom(l.colors, st.lit!)) if (st.isDark(c)) {
        expect([c - l.n, c + l.n, c - 1, c + 1].some((m) => st.lit!.has(m) && l.colors[m] === l.colors[c])).toBe(true);
      }
      for (const c of l.creatures) expect(st.reveal(c)).toBe('found');
      expect(st.lit!.size).toBe(l.colors.length);
      st.restart();
      expect([...st.lit!]).toEqual(start);
    }
  });

  it('never warns about a color that is still dark', () => {
    const l = boards[0];
    const st = new PuzzleState(l, () => 0, 'dark', l.lamps);
    const hidden = l.colors[l.colors.findIndex((_, c) => st.isDark(c))];
    l.colors.forEach((c, cell) => { if (c === hidden) st.toggleMark(cell); });
    expect(st.emptyGroups().some((g) => g.type === 'color' && g.index === hidden)).toBe(false);
  });

  it('a level played normally has no dark tiles', () => {
    const l = CAMPAIGN.find((x) => x.challenge === 'dark')!;
    expect(new PuzzleState(l, () => 0, 'none', l.lamps).lit).toBeNull();
  });
});

describe('challenge rewards', () => {
  const win = (level: number, twist: 'crosses' | 'nocross' | 'dark', hadStar = false, planetDone = false) => ({ level, twist, planet: planetForLevel(level), hadStar, planetDone });

  it('pays one Hint for the first win only, across relaunches', () => {
    const store = mem();
    expect(new ChallengeRewards(store).win(win(604, 'nocross'))).toEqual({ hint: true, reveal: false });
    expect(new ChallengeRewards(store).win(win(604, 'nocross', true))).toEqual({ hint: false, reveal: false });
  });

  it('is won only under the special rule with no misses', () => {
    expect(winsChallenge('nocross', 'nocross', 0)).toBe(true);
    expect(winsChallenge('nocross', 'nocross', 1)).toBe(false);
    expect(winsChallenge('nocross', 'none', 0)).toBe(false);
    expect(winsChallenge(undefined, 'none', 0)).toBe(false);
  });

  it('a clear with misses gives no challenge star; a clean replay does, and a star already earned stays', () => {
    const book = new StarBook(mem());
    expect(book.record(874, 9, 1 as never, { ms: 1, misses: 2 }, winsChallenge('crosses', 'crosses', 2))).toEqual(['clear', 'fast']);
    expect(book.get(874)!.challenge).toBe(false);
    expect(book.record(874, 9, 1 as never, { ms: 1, misses: 0 }, winsChallenge('crosses', 'crosses', 0))).toEqual(['clean', 'challenge']);
    book.record(874, 9, 1 as never, { ms: 1, misses: 1 }, winsChallenge('crosses', 'crosses', 1));
    expect(book.get(874)!.challenge).toBe(true);
  });

  it('says what a clean replay still earns', () => {
    expect(missedNote(true, false)).toMatch(/star and \+1 Hint/);
    expect(missedNote(true, true)).toBe('Win with no misses for +1 Hint.');
    expect(missedNote(false, true)).toBe('');
  });

  it('a Crosses first star from before 1.4.0 is a replay; a level with a new challenge still pays', () => {
    const r = new ChallengeRewards(mem());
    expect(r.win(win(614, 'crosses', true)).hint).toBe(false);
    expect(r.win(win(624, 'nocross', true)).hint).toBe(true);
    expect(r.win(win(804, 'crosses', true)).hint).toBe(true);
  });

  it('pays one Reveal per planet, also when its stars were already complete', () => {
    const store = mem();
    expect(new ChallengeRewards(store).win(win(614, 'crosses', true, true))).toEqual({ hint: false, reveal: true });
    const r = new ChallengeRewards(store);
    expect(r.win(win(624, 'nocross', true, true))).toEqual({ hint: true, reveal: false });
    expect(r.win(win(654, 'crosses', false, true))).toEqual({ hint: true, reveal: true });
  });

  it('keeps bonus stars won under No wrong marks (a 1.3.1 save) on levels that are still challenges', () => {
    const store = mem();
    // Bits: cleared, no misses, under par, challenge.
    store.setItem('crystalien.stars.v1', JSON.stringify({ 604: [15, 60000], 614: [9, 90000] }));
    const book = new StarBook(store);
    expect(book.get(604)).toEqual({ clear: true, clean: true, fast: true, bestMs: 60000, challenge: true });
    const { first, last } = planetRange(planetForLevel(604));
    expect(book.bonus(first, last)).toBe(2);
    // The same levels as in 1.3.1.
    expect(CAMPAIGN.slice(600, 650).filter((l) => l.challenge).map((l) => l.number)).toEqual([604, 614, 624, 634, 646]);
  });
});
