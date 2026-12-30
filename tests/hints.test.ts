import { describe, expect, it } from 'vitest';
import { alienHint, cleanupCells, eliminateHint, trickyMarks } from '../src/game/hints';
import { PuzzleState } from '../src/game/state';
import { HintWallet, STARTING_HINTS, type RewardedAds } from '../src/game/wallet';
import { weekendLevel } from '../src/game/weekend';
import { CAMPAIGN } from '../src/puzzle/campaign';
import { dailyLevel, dayOf } from '../src/puzzle/daily';
import { darkStep, knownFrom } from '../src/puzzle/dark';
import { deduce } from '../src/puzzle/deduce';

const fresh = (i: number) => new PuzzleState(CAMPAIGN[i], () => 0);

describe('deduce with a starting position', () => {
  it('maxSteps stops after the next step', () => {
    const r = deduce(CAMPAIGN[0].colors, { maxSteps: 1 });
    expect(r.steps.length).toBe(1);
  });
  it('found aliens are placed before the first step and still solve', () => {
    const b = CAMPAIGN[5];
    const r = deduce(b.colors, { start: { creatures: [b.creatures[0], b.creatures[1]] } });
    expect(r.solved).toBe(true);
    expect(r.creatures.sort((x, y) => x - y)).toEqual([...b.creatures].sort((x, y) => x - y));
  });
});

describe('Eliminate hint', () => {
  it('never crosses out an alien, and repeated use solves every board in the campaign', () => {
    for (let i = 0; i < CAMPAIGN.length; i++) {
      const st = fresh(i);
      const aliens = new Set(st.board.creatures);
      for (let guard = 0; guard < 400 && !st.complete; guard++) {
        const h = eliminateHint(st);
        expect(h, `${st.board.id}: stalled`).not.toBeNull();
        expect(h!.kind).not.toBe('fallback');
        for (const c of h!.cells) expect(aliens.has(c), `${st.board.id}: X on alien`).toBe(false);
        st.hintMarks(h!.cells);
        // The player reveals any alien the hint points at, or any group's last open tile.
        if (h!.focus !== undefined) expect(st.reveal(h!.focus)).toBe('found');
      }
      expect(st.complete, st.board.id).toBe(true);
      expect(st.missCount).toBe(0);
    }
  }, 120000);

  it('cleans up around a found alien first', () => {
    const st = fresh(0);
    st.reveal(st.board.creatures[0]);
    const h = eliminateHint(st)!;
    expect(h.kind).toBe('cleanup');
    expect(h.cells).toEqual(cleanupCells(st));
    expect(h.cells.length).toBeGreaterThan(0);
  });

  it('ignores a wrong X and does not touch the undo stack', () => {
    const st = fresh(0);
    st.toggleMark(st.board.creatures[0]);
    const h = eliminateHint(st)!;
    expect(h.cells).not.toContain(st.board.creatures[0]);
    st.hintMarks(h.cells);
    st.undo();
    expect(st.marks[st.board.creatures[0]]).toBe(false);
    for (const c of h.cells) expect(st.marks[c]).toBe(true);
  });
});

describe('Alien hint', () => {
  it('reveals a real alien without a miss, clearing an X on it', () => {
    const st = fresh(3);
    for (const c of st.board.creatures) st.toggleMark(c);
    const cell = alienHint(st)!;
    expect(st.board.creatures).toContain(cell);
    expect(st.hintReveal(cell)).toBe(true);
    expect(st.found.has(cell)).toBe(true);
    expect(st.marks[cell]).toBe(false);
    expect(st.missCount).toBe(0);
    expect(st.hintsUsed).toBe(1);
  });
  it('can finish a board on its own', () => {
    const st = fresh(12);
    while (!st.complete) st.hintReveal(alienHint(st)!);
    expect(alienHint(st)).toBeNull();
  });
});

describe('HintWallet', () => {
  const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };
  const ads = (ok: boolean): RewardedAds => ({ ready: () => true, show: async () => ok });

  it('starts with the free hints, spends, refuses at zero and persists', () => {
    const store = mem();
    const w = new HintWallet(ads(true), store);
    expect(w.count('alien')).toBe(STARTING_HINTS.alien);
    for (let i = 0; i < STARTING_HINTS.alien; i++) expect(w.spend('alien')).toBe(true);
    expect(w.spend('alien')).toBe(false);
    expect(new HintWallet(ads(true), store).count('alien')).toBe(0);
  });
  it('grants hints only for a fully watched ad', async () => {
    const w = new HintWallet(ads(false), mem());
    const before = w.count('eliminate');
    expect(await w.earn('eliminate')).toBe(false);
    expect(w.count('eliminate')).toBe(before);
    const w2 = new HintWallet(ads(true), mem());
    expect(await w2.earn('eliminate')).toBe(true);
    expect(w2.count('eliminate')).toBe(before + 1);
  });
});

describe('affirmations (trickyMarks)', () => {
  it('praises an X that the deducer reaches with a real technique, and nothing else', () => {
    let praised = 0, silentCleanup = 0;
    for (let i = 0; i < 60; i++) {
      const st = new PuzzleState(CAMPAIGN[i], () => 0);
      const aliens = new Set(st.board.creatures);
      // An X on an alien is never praised.
      expect(trickyMarks(st, [st.board.creatures[0]])).toBeNull();
      const h = eliminateHint(st);
      if (h && h.kind !== 'single' && h.kind !== 'cleanup') {
        for (const c of h.cells) st.marks[c] = true;
        expect(trickyMarks(st, h.cells), st.board.id).toBe(h.kind);
        praised++;
      }
      // Cleanup around a found alien is never praised.
      const st2 = new PuzzleState(CAMPAIGN[i], () => 0);
      st2.reveal(st2.board.creatures[0]);
      const clean = cleanupCells(st2);
      for (const c of clean) st2.marks[c] = true;
      expect(trickyMarks(st2, clean)).toBeNull();
      silentCleanup++;
      expect(aliens.size).toBe(st.n);
    }
    expect(praised).toBeGreaterThan(0);
    expect(silentCleanup).toBe(60);
  });

  it('does not praise a lucky guess far from the logic', () => {
    // On a fresh 9×9 board, a random empty tile that no early step rules out gets no praise.
    const b = CAMPAIGN.find((l) => l.n === 9)!;
    const st = new PuzzleState(b, () => 0);
    const early = new Set(deduce(b.colors, { maxSteps: 4 }).steps.flatMap((s) => s.eliminate));
    const guess = b.colors.map((_, c) => c).find((c) => !b.creatures.includes(c) && !early.has(c))!;
    st.marks[guess] = true;
    expect(trickyMarks(st, [guess])).toBeNull();
  });
});

describe('short hint lines', () => {
  it('are about ten words and never name row or column numbers, across the whole campaign', () => {
    let longest = 0;
    for (let i = 0; i < CAMPAIGN.length; i++) {
      const st = new PuzzleState(CAMPAIGN[i], () => 0);
      for (let guard = 0; guard < 400 && !st.complete; guard++) {
        const h = eliminateHint(st)!;
        expect(h.text, `${st.board.id}: ${h.text}`).not.toMatch(/\d{2,}|(row|column) \d/);
        longest = Math.max(longest, h.text.split(/\s+/).length);
        st.hintMarks(h.cells);
        if (h.focus !== undefined) st.reveal(h.focus);
      }
    }
    expect(longest).toBeLessThanOrEqual(13);
  }, 120000);
});

describe('Lights out hints', () => {
  const saturday = dayOf(2026, 12, 26), wednesday = dayOf(2026, 12, 30);
  const boards = [
    ...CAMPAIGN.filter((l) => l.challenge === 'dark'),
    ...Array.from({ length: 110 }, (_, w) => weekendLevel(saturday + 7 * w, 1)).filter((l) => l.weekend.twist === 'dark'),
    ...Array.from({ length: 220 }, (_, w) => dailyLevel(wednesday + 7 * w)).filter((l) => l.daily.twist === 'dark'),
  ];
  const start = (l: (typeof boards)[number]) => new PuzzleState(l, () => 0, 'dark', l.lamps);
  /** The board as the player sees it: every color they can't tell is replaced by one that isn't in the game. */
  const seen = (st: PuzzleState) => { const known = knownFrom(st.board.colors, st.lit!); return st.board.colors.map((c, k) => (known.has(k) ? c : 99)); };
  /** Does what the hint says: the X's it rings, or the last open tile of the group it points to. */
  const follow = (st: PuzzleState) => {
    const h = eliminateHint(st)!;
    expect(h, st.board.id).not.toBeNull();
    expect(h.focus, 'never points at the alien').toBeUndefined();
    expect(h.cells.filter((c) => st.board.creatures.includes(c)), st.board.id).toEqual([]);
    if (h.kind !== 'single') { expect(h.cells.length).toBeGreaterThan(0); st.hintMarks(h.cells); return h; }
    expect(h.cells).toEqual([]);
    expect(h.why).toEqual([]);
    const { type, index } = h.where![0], n = st.n;
    const left = st.board.colors.flatMap((c, k) => ((type === 'row' ? Math.floor(k / n) : type === 'col' ? k % n : c) === index && !st.marks[k] && !st.isRevealed(k) ? [k] : []));
    expect(left.length, st.board.id).toBe(1);
    expect(st.reveal(left[0])).toBe('found');
    return h;
  };

  it('solve every board with no misses, also from halfway, and use only what shows', () => {
    for (const [i, l] of boards.entries()) for (const early of [0, 1 + (i % 4)]) {
      const st = start(l);
      // Aliens opened early, in an order of the player's own.
      for (let k = 0; k < early; k++) st.reveal(l.creatures[(i + k * 3) % l.n]);
      for (let guard = 0; guard < 300 && !st.complete; guard++) {
        const view = { lit: st.lit!, found: [...st.found], open: st.marks.map((m, c) => !m && !st.misses.has(c)) };
        expect(darkStep({ grid: seen(st), ...view }), l.id).toEqual(darkStep({ grid: st.board.colors, ...view }));
        follow(st);
      }
      expect(st.complete, l.id).toBe(true);
      expect(st.missCount).toBe(0);
    }
  }, 60000);

  it("level 884 as Chris was stuck on it: counts the dark tiles, and gets to the end", () => {
    const l = CAMPAIGN[883], st = start(l), at = (r: number, c: number) => (r - 1) * 9 + c - 1;
    for (const c of [at(2, 5), at(4, 1), at(5, 3), at(7, 4), at(8, 2), at(9, 6)]) expect(st.reveal(c)).toBe('found');
    expect(st.reveal(at(6, 7))).toBe('empty');
    const open = [at(1, 7), at(1, 8), at(1, 9), at(3, 7), at(3, 8), at(3, 9), at(6, 8), at(6, 9)];
    st.hintMarks(l.colors.map((_, k) => k).filter((k) => !open.includes(k) && !st.isRevealed(k)));
    const h = follow(st);
    expect(h.kind).toBe('lock');
    expect(h.text).toBe('Every open tile in this row is Teal. Other Teal tiles are empty.');
    expect(h.cells).toEqual([at(3, 7), at(3, 8)]);
    for (let guard = 0; guard < 30 && !st.complete; guard++) follow(st);
    expect(st.complete).toBe(true);
    expect(st.missCount).toBe(1);
  });

  it("says when an X on an alien has filled a row or column, without saying which", () => {
    const st = start(CAMPAIGN[883]);
    while (eliminateHint(st)!.kind !== 'single') st.hintMarks(eliminateHint(st)!.cells);
    const step = darkStep({ grid: st.board.colors, lit: st.lit!, found: [], open: st.marks.map((m) => !m) })!;
    st.toggleMark((step as { place: number }).place);
    const h = eliminateHint(st)!;
    expect(h.text).toMatch(/one of those X's is wrong/);
    expect(h.focus).toBeUndefined();
  });
});
