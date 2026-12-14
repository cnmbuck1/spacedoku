import { describe, expect, it } from 'vitest';
import { alienHint, cleanupCells, eliminateHint, trickyMarks } from '../src/game/hints';
import { PuzzleState } from '../src/game/state';
import { HintWallet, STARTING_HINTS, type RewardedAds } from '../src/game/wallet';
import { CAMPAIGN } from '../src/puzzle/campaign';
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
