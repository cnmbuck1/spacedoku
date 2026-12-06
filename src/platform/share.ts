// The native share sheet (Capacitor Share on iPhone), the Web Share API in a browser, else the clipboard.

import { Capacitor } from '@capacitor/core';
import { Share } from '@capacitor/share';

/** Opens the share sheet with this text. Resolves 'shared', 'copied' (clipboard fallback), or 'cancelled'. */
export async function shareText(text: string): Promise<'shared' | 'copied' | 'cancelled'> {
  try {
    if (Capacitor.isNativePlatform()) { await Share.share({ text }); return 'shared'; }
    if (navigator.share) { await navigator.share({ text }); return 'shared'; }
  } catch (e) {
    // Closing the sheet rejects; that's not an error worth showing.
    if (String((e as Error)?.message ?? e).match(/cancel|abort/i)) return 'cancelled';
  }
  try { await navigator.clipboard.writeText(text); return 'copied'; } catch { return 'cancelled'; }
}
