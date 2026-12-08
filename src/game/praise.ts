// When a player's own X earns an affirmation, and what it says. A middle ground (Chris, build 4): every real
// technique counts, locks included, with a gap between two and a cap per attempt so it never chatters.
// Cleanup around a found alien and lucky guesses never earn one.

import type { MarkSkill } from './hints';

/** Shortest gap between two affirmations, ms. */
export const PRAISE_GAP_MS = 12_000;
/** Most affirmations in one attempt. */
export const PRAISE_PER_BOARD = 5;
/** Techniques that earn an affirmation. */
export const PRAISE_SKILLS: readonly MarkSkill[] = ['lock', 'touch', 'set', 'contradiction', 'chain'];

/** Short and varied, by technique; never the same line twice in a row. */
export const PRAISE: Record<MarkSkill, string[]> = {
  lock: ['Sharp eye', 'Nice read', 'Clean logic', 'Spot on'],
  touch: ['Smart, they\'d touch', 'Nice spacing logic', 'Clever squeeze'],
  set: ['Brilliant', 'Master logic', 'Big-brain move'],
  contradiction: ['Genius', 'Deep thinking', 'Stellar logic'],
  chain: ['Chain master', 'Thinking moves ahead', 'Expert play'],
};

export class PraisePolicy {
  private last = -Infinity;
  private count = 0;
  private lastText = '';

  /** A new attempt: the per-board cap starts over (the gap carries on). */
  reset() { this.count = 0; }

  /** The line to show for this X, or null when it should stay quiet. */
  pick(skill: MarkSkill | null, now: number, rand = Math.random): string | null {
    if (!skill || !PRAISE_SKILLS.includes(skill)) return null;
    if (now - this.last < PRAISE_GAP_MS || this.count >= PRAISE_PER_BOARD) return null;
    const pool = PRAISE[skill].filter((t) => t !== this.lastText);
    const text = pool[Math.floor(rand() * pool.length)];
    this.last = now; this.count++; this.lastText = text;
    return text;
  }
}

/**
 * No-touch time before the Stuck reminder: 40 s on 6×6 up to 60 s on 10×10. Chris (2026-12-07): give players time to
 * study the board first.
 */
export function idleNudgeMs(n: number): number {
  return (40 + Math.max(0, Math.min(4, n - 6)) * 5) * 1000;
}
