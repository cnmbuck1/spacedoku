import { describe, expect, it } from 'vitest';
import { Purchases, REMOVE_ADS, SHOP } from '../src/game/shop';

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };
const pouch = SHOP.find((p) => p.kind === 'consumable')!;

describe('Purchases', () => {
  it('credits a consumable once per transaction', () => {
    const p = new Purchases(mem());
    expect(p.credit(pouch.id, 't1')).toEqual(pouch.grants);
    expect(p.credit(pouch.id, 't1')).toBeNull();
    expect(p.credit(pouch.id, 't2')).toEqual(pouch.grants);
  });
  it('Remove Ads gives its hints the first time only, and restore grants none', () => {
    const store = mem();
    const p = new Purchases(store);
    expect(p.adFree).toBe(false);
    expect(p.credit(REMOVE_ADS, 'a1')).not.toBeNull();
    expect(p.adFree).toBe(true);
    expect(p.credit(REMOVE_ADS, 'a2')).toBeNull();
    const again = new Purchases(store);
    expect(again.adFree).toBe(true);
    const fresh = new Purchases(mem());
    fresh.setOwned([REMOVE_ADS, pouch.id]);
    expect(fresh.adFree).toBe(true);
    expect(fresh.owns(pouch.id)).toBe(false);
  });
  it('ignores unknown products', () => {
    expect(new Purchases(mem()).credit('com.example.other', 'x')).toBeNull();
  });
});
