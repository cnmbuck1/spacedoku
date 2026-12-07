// In-app purchases through StoreKit 2, via the app's own native plugin (ios/App/App/StorePlugin.swift).
// No third-party SDK. In a browser there is no store: products() is empty and purchases are refused.

import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';

export interface StoreProduct { id: string; title: string; description: string; price: string }
export interface StoreTransaction { id: string; transactionId: string }
export type PurchaseResult = { state: 'purchased'; id: string; transactionId: string } | { state: 'cancelled' | 'pending' | 'failed'; message?: string };

interface StorePlugin {
  products(o: { ids: string[] }): Promise<{ products: StoreProduct[] }>;
  purchase(o: { id: string }): Promise<{ state: 'purchased' | 'cancelled' | 'pending'; id?: string; transactionId?: string }>;
  /** Syncs with the App Store (may ask the player to sign in), then lists owned non-consumables. */
  restore(): Promise<{ ids: string[] }>;
  /** Owned non-consumables, without contacting the App Store. */
  entitlements(): Promise<{ ids: string[] }>;
  addListener(event: 'transaction', fn: (t: StoreTransaction) => void): Promise<PluginListenerHandle>;
}

const native = Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'ios';
const S = native ? registerPlugin<StorePlugin>('Store') : null;

export const hasStore = () => !!S;

export async function loadProducts(ids: string[]): Promise<StoreProduct[]> {
  if (!S) return [];
  try { return (await S.products({ ids })).products; } catch { return []; }
}

export async function buy(id: string): Promise<PurchaseResult> {
  if (!S) return { state: 'failed', message: 'Purchases work in the iPhone app.' };
  try {
    const r = await S.purchase({ id });
    if (r.state === 'purchased' && r.id && r.transactionId) return { state: 'purchased', id: r.id, transactionId: r.transactionId };
    return { state: r.state === 'purchased' ? 'failed' : r.state };
  } catch (e) { return { state: 'failed', message: e instanceof Error ? e.message : String(e) }; }
}

export async function restorePurchases(): Promise<string[] | null> {
  if (!S) return null;
  try { return (await S.restore()).ids; } catch { return null; }
}

export async function ownedProducts(): Promise<string[]> {
  if (!S) return [];
  try { return (await S.entitlements()).ids; } catch { return []; }
}

/** Purchases that finish outside a buy() call (Ask to Buy approvals, interrupted purchases). */
export function onTransaction(fn: (t: StoreTransaction) => void) {
  S?.addListener('transaction', fn).catch(() => {});
}
