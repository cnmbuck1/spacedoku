// What the Shop sells (Chris, 2026-12-07: Remove Ads + hint packs) and what each purchase gives.
// Product ids must match App Store Connect exactly.

import type { HintCounts } from './wallet';

export type ProductKind = 'nonconsumable' | 'consumable';

export interface ShopItem {
  id: string;
  kind: ProductKind;
  /** Shown until the App Store's own name and price load. */
  title: string;
  blurb: string;
  fallbackPrice: string;
  /** Hints added to the wallet on purchase (once, for Remove Ads). */
  grants: HintCounts;
  /** Color index of the crystal drawn as the item's icon. */
  icon: number;
}

export const REMOVE_ADS = 'com.cnmbuckstudios.crystalien.removeads';

export const SHOP: readonly ShopItem[] = [
  { id: REMOVE_ADS, kind: 'nonconsumable', title: 'Remove Ads', blurb: 'Skip every video, keep the reward. Plus 5 Hints, 2 Reveals.', fallbackPrice: '$2.99', grants: { eliminate: 5, alien: 2 }, icon: 6 },
  { id: 'com.cnmbuckstudios.crystalien.hints.small', kind: 'consumable', title: 'Hint Pouch', blurb: '10 Hints and 3 Reveals', fallbackPrice: '$0.99', grants: { eliminate: 10, alien: 3 }, icon: 4 },
  { id: 'com.cnmbuckstudios.crystalien.hints.large', kind: 'consumable', title: 'Hint Chest', blurb: '40 Hints and 12 Reveals', fallbackPrice: '$2.99', grants: { eliminate: 40, alien: 12 }, icon: 2 },
];

export const shopItem = (id: string) => SHOP.find((p) => p.id === id);

const OWNED_KEY = 'crystalien.owned.v1';
const SEEN_KEY = 'crystalien.txns.v1';

interface Storage { getItem(k: string): string | null; setItem(k: string, v: string): void }

/** What the player owns, and which transactions were already credited, so nothing is granted twice. */
export class Purchases {
  private owned = new Set<string>();
  private seen = new Set<string>();

  constructor(private store: Storage | null = typeof localStorage !== 'undefined' ? localStorage : null) {
    try { for (const id of JSON.parse(this.store?.getItem(OWNED_KEY) ?? '[]')) this.owned.add(String(id)); } catch { /* start empty */ }
    try { for (const id of JSON.parse(this.store?.getItem(SEEN_KEY) ?? '[]')) this.seen.add(String(id)); } catch { /* start empty */ }
  }

  owns(id: string) { return this.owned.has(id); }
  get adFree() { return this.owned.has(REMOVE_ADS); }

  /**
   * A verified transaction. Returns the hints to add, or null if this transaction was already credited.
   * A non-consumable gives its hints only the first time it becomes owned (not again on restore or reinstall).
   */
  credit(productId: string, transactionId: string): HintCounts | null {
    const item = shopItem(productId);
    if (!item || this.seen.has(transactionId)) return null;
    this.seen.add(transactionId);
    let gift: HintCounts | null = item.grants;
    if (item.kind === 'nonconsumable') {
      if (this.owned.has(productId)) gift = null;
      this.owned.add(productId);
    }
    this.save();
    return gift;
  }

  /** Restore or launch check: the non-consumables the App Store says the player owns. Grants no hints. */
  setOwned(ids: string[]) {
    for (const id of ids) if (shopItem(id)?.kind === 'nonconsumable') this.owned.add(id);
    this.save();
  }

  private save() {
    try {
      this.store?.setItem(OWNED_KEY, JSON.stringify([...this.owned]));
      this.store?.setItem(SEEN_KEY, JSON.stringify([...this.seen].slice(-200)));
    } catch { /* private mode */ }
  }
}
