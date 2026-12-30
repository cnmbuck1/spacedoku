// What a won challenge level pays (Chris, 2026-12-28): 1 Hint the first time each one is won, and 1 Reveal once every
// challenge on a planet is won. Playing one again never pays again. No DOM here, so it is unit tested.
//
// Winning takes the special rule and no misses (Chris, 2026-12-30: just finishing the level should not be the challenge).
// Time doesn't count. With misses the level is still cleared, and a clean replay earns the star and the Hint. Stars won
// with misses before this rule are kept.
//
// Bonus stars earned before 1.4.0 all count. A Crosses first level already won is a replay, so it pays nothing. The levels
// that were No wrong marks have a new challenge now, so winning that one pays its Hint even with the old star. A planet
// whose stars were all earned before pays its Reveal with the next challenge win there.

import type { Challenge, Twist } from '../puzzle/twists';
import type { HintCounts } from './wallet';

export const CHALLENGE_HINT: HintCounts = { eliminate: 1, alien: 0 };
export const PLANET_REVEAL: HintCounts = { eliminate: 0, alien: 1 };

/** Crosses first levels that were No wrong marks before 1.4.0: an old star there wasn't for this challenge. */
const SWITCHED_TO_CROSSES = new Set([804, 1246]);

interface Storage { getItem(k: string): string | null; setItem(k: string, v: string): void }
export const CHALLENGES_KEY = 'crystalien.challenges.v1';

export interface ChallengeWin {
  level: number;
  twist: Challenge;
  planet: number;
  /** The level already had its bonus star before this win. */
  hadStar: boolean;
  /** Every challenge level on the planet has its bonus star, this win included. */
  planetDone: boolean;
}
export interface ChallengePay { hint: boolean; reveal: boolean }

/** A finished board wins its level's challenge: played with the special rule on, and without a miss. */
export function winsChallenge(challenge: Challenge | undefined, twist: Twist, misses: number): boolean {
  return !!challenge && twist === challenge && misses === 0;
}

/** What the finish card says after a challenge is cleared with misses, or '' when there is nothing left to earn. */
export function missedNote(owed: boolean, hasStar: boolean): string {
  if (owed) return hasStar ? 'Win with no misses for +1 Hint.' : 'Win with no misses for the star and +1 Hint.';
  return hasStar ? '' : 'Win with no misses for the star.';
}

/** Which challenge levels and planets have paid, saved on the device. */
export class ChallengeRewards {
  private levels = new Set<number>();
  private planets = new Set<number>();
  constructor(private store: Storage | null = typeof localStorage !== 'undefined' ? localStorage : null) {
    try {
      const s = JSON.parse(this.store?.getItem(CHALLENGES_KEY) ?? 'null');
      if (Array.isArray(s?.levels)) this.levels = new Set(s.levels.map(Number));
      if (Array.isArray(s?.planets)) this.planets = new Set(s.planets.map(Number));
    } catch { /* fresh */ }
  }

  /** Winning this level's challenge would pay a Hint. */
  owed(level: number, twist: Challenge, hasStar: boolean): boolean {
    return !this.levels.has(level) && !(twist === 'crosses' && hasStar && !SWITCHED_TO_CROSSES.has(level));
  }

  /** The planet's Reveal has been paid. */
  planetPaid(planet: number) { return this.planets.has(planet); }

  /** Records a win and says what it pays. */
  win(w: ChallengeWin): ChallengePay {
    const hint = this.owed(w.level, w.twist, w.hadStar);
    const reveal = w.planetDone && !this.planets.has(w.planet);
    this.levels.add(w.level);
    if (reveal) this.planets.add(w.planet);
    try { this.store?.setItem(CHALLENGES_KEY, JSON.stringify({ levels: [...this.levels], planets: [...this.planets] })); } catch { /* private mode */ }
    return { hint, reveal };
  }
}
