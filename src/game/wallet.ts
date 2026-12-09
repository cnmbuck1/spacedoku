// The hint wallet: how many Eliminate and Alien hints the player holds, saved on the device. Hints are earned
// by watching a rewarded ad. Ads are not integrated yet, so the ad provider is a stub; a real SDK (AdMob,
// AppLovin MAX, ...) plugs in by implementing RewardedAds and passing it to the wallet. Nothing else changes.

import type { HintKind } from './hints';

export type HintCounts = Record<HintKind, number>;

/** Free hints a new player starts with. */
export const STARTING_HINTS: HintCounts = { eliminate: 3, alien: 1 };
/** Hints granted for one fully watched rewarded ad. */
export const HINTS_PER_AD: HintCounts = { eliminate: 1, alien: 1 };

/** Where a rewarded video is offered: a hint button, or the Out-of-misses bar (keep the streak and continue). */
export type AdPlacement = HintKind | 'continue';

/**
 * A rewarded video ad. `show` resolves true only when the player watched it to the end and earned the reward,
 * false if they closed it early, it failed to load, or no ad was available.
 */
export interface RewardedAds {
  /** An ad is loaded and can be shown now. */
  ready(): boolean;
  show(placement: AdPlacement): Promise<boolean>;
}

/** An ad between levels (interstitial). Remove Ads turns these off; rewarded videos are not affected. */
export interface InterstitialAds {
  ready(): boolean;
  /** Resolves when the ad closes. */
  show(): Promise<void>;
}

/**
 * Ads are switched on only once a real ad SDK is in. Version 1.0 ships with none (App Review rejects placeholder ads and
 * selling Remove Ads with no ads), so the video offers, the streak continue and Remove Ads are hidden until this is true.
 */
export const ADS_ENABLED = false;

/** Stand-in until an ad SDK is added: "plays" through a callback (the app shows a short placeholder) and always rewards. */
export class StubRewardedAds implements RewardedAds {
  constructor(private play: (placement: AdPlacement) => Promise<boolean>) {}
  ready() { return ADS_ENABLED; }
  show(placement: AdPlacement) { return this.play(placement); }
}

const KEY = 'crystalien.hints.v1';

interface Storage { getItem(k: string): string | null; setItem(k: string, v: string): void }

export class HintWallet {
  private counts: HintCounts;

  constructor(private ads: RewardedAds, private store: Storage | null = typeof localStorage !== 'undefined' ? localStorage : null) {
    this.counts = { ...STARTING_HINTS };
    try {
      const saved = JSON.parse(this.store?.getItem(KEY) ?? 'null');
      if (saved && typeof saved.eliminate === 'number' && typeof saved.alien === 'number') this.counts = { eliminate: saved.eliminate, alien: saved.alien };
    } catch { /* corrupt or blocked storage: keep the starting hints */ }
  }

  count(kind: HintKind) { return this.counts[kind]; }

  /** Spends one hint. Returns false (and spends nothing) when the player has none. */
  spend(kind: HintKind): boolean {
    if (this.counts[kind] <= 0) return false;
    this.counts[kind]--;
    this.save();
    return true;
  }

  /** Gives one back (the hint turned out to have nothing to do). */
  refund(kind: HintKind) { this.counts[kind]++; this.save(); }

  /** Adds free hints (the Daily Puzzle's gift). */
  grant(gift: Partial<HintCounts>) {
    for (const k of ['eliminate', 'alien'] as const) this.counts[k] += Math.max(0, gift[k] ?? 0);
    this.save();
  }

  adReady() { return this.ads.ready(); }

  /** Plays a rewarded ad for this hint type. On a full watch, adds the reward and returns true. */
  async earn(kind: HintKind): Promise<boolean> {
    if (!this.ads.ready()) return false;
    const ok = await this.ads.show(kind);
    if (ok) { this.counts[kind] += HINTS_PER_AD[kind]; this.save(); }
    return ok;
  }

  private save() {
    try { this.store?.setItem(KEY, JSON.stringify(this.counts)); } catch { /* private mode */ }
  }
}
