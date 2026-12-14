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
  environment(): Promise<{ testflight: boolean }>;
  requestReview(): Promise<{ asked: boolean }>;
  addListener(event: 'transaction', fn: (t: StoreTransaction) => void): Promise<PluginListenerHandle>;
}

const native = Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'ios';
const S = native ? registerPlugin<StorePlugin>('Store') : null;

export const hasStore = () => !!S;

/** Why the last loadProducts() came back short: StoreKit's error, or the ids the App Store didn't return. */
export let productsProblem = '';

export async function loadProducts(ids: string[]): Promise<StoreProduct[]> {
  if (!S) return [];
  try {
    const ps = (await S.products({ ids })).products;
    const missing = ids.filter((id) => !ps.some((p) => p.id === id));
    productsProblem = missing.length ? `App Store returned no product for ${missing.join(', ')}` : '';
    return ps;
  } catch (e) {
    productsProblem = e instanceof Error ? e.message : String(e);
    return [];
  }
}

/** This copy came from TestFlight (sandbox receipt). False in a browser and on App Store installs. */
export async function isTestFlight(): Promise<boolean> {
  if (!S) return false;
  try { return (await S.environment()).testflight === true; } catch { return false; }
}

/** Apple's rating sheet (iOS decides if it shows). No-op off iOS. */
export async function requestReview(): Promise<void> {
  if (!S) return;
  try { await S.requestReview(); } catch { /* older build */ }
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
