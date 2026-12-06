// When a player's own X earns an affirmation, and what it says. Kept rare so it stays special: only the harder
// techniques, a long gap between two, and a small cap per attempt. Plain locks (the bread-and-butter step) and
// cleanup never earn one.

import type { MarkSkill } from './hints';

/** Shortest gap between two affirmations, ms. */
export const PRAISE_GAP_MS = 30_000;
/** Most affirmations in one attempt. */
export const PRAISE_PER_BOARD = 3;
/** Techniques that earn an affirmation. */
export const PRAISE_SKILLS: readonly MarkSkill[] = ['touch', 'set', 'contradiction'];

/** Short and varied, by technique; never the same line twice in a row. */
export const PRAISE: Record<MarkSkill, string[]> = {
  lock: ['Sharp eye'],
  touch: ['Smart, they\'d touch', 'Nice spacing logic', 'Clever squeeze'],
  set: ['Brilliant', 'Master logic', 'Big-brain move'],
  contradiction: ['Genius', 'Deep thinking', 'Stellar logic'],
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
