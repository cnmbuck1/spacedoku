// What the Shop sells (Chris, 2026-12-07: Remove Ads + three hint bundles) and what each purchase gives.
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
  /** A small badge, e.g. "Best value". */
  tag?: string;
}

export const REMOVE_ADS = 'com.cnmbuckstudios.crystalien.removeads';

export const SHOP: readonly ShopItem[] = [
  { id: REMOVE_ADS, kind: 'nonconsumable', title: 'Remove Ads', blurb: 'No ads between levels. Plus 5 Hints and 2 Reveals.', fallbackPrice: '$2.99', grants: { eliminate: 5, alien: 2 }, icon: 6 },
  { id: 'com.cnmbuckstudios.crystalien.bundle.starter', kind: 'consumable', title: 'Starter Bundle', blurb: '3 Hints and 1 Reveal', fallbackPrice: '$0.99', grants: { eliminate: 3, alien: 1 }, icon: 4 },
  { id: 'com.cnmbuckstudios.crystalien.bundle.value', kind: 'consumable', title: 'Value Bundle', blurb: '12 Hints and 4 Reveals', fallbackPrice: '$2.99', grants: { eliminate: 12, alien: 4 }, icon: 2, tag: 'Best value' },
  { id: 'com.cnmbuckstudios.crystalien.bundle.mega', kind: 'consumable', title: 'Mega Bundle', blurb: '30 Hints and 12 Reveals', fallbackPrice: '$6.99', grants: { eliminate: 30, alien: 12 }, icon: 0 },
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
