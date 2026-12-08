// Local notifications through @capacitor/local-notifications. Native only: in the browser every call is a no-op and
// permission reads as 'unavailable'.

import { Capacitor } from '@capacitor/core';
import type { Reminder } from '../game/reminders';

const native = Capacitor.isNativePlatform();
let plugin: Promise<typeof import('@capacitor/local-notifications')> | null = null;
const ln = () => (plugin ??= import('@capacitor/local-notifications')).then((m) => m.LocalNotifications);

export type NotifyPermission = 'granted' | 'denied' | 'prompt' | 'unavailable';

export async function notifyPermission(): Promise<NotifyPermission> {
  if (!native) return 'unavailable';
  try { const p = await (await ln()).checkPermissions(); return p.display === 'granted' ? 'granted' : p.display === 'denied' ? 'denied' : 'prompt'; } catch { return 'unavailable'; }
}

/** Shows the iOS permission prompt (once; iOS remembers the answer). True when allowed. */
export async function requestNotify(): Promise<boolean> {
  if (!native) return false;
  try { return (await (await ln()).requestPermissions()).display === 'granted'; } catch { return false; }
}

/** Replaces every reminder this app scheduled with `list` (an empty list just clears them). */
export async function setReminders(list: Reminder[]): Promise<void> {
  if (!native) return;
  try {
    const p = await ln();
    const pending = await p.getPending();
    if (pending.notifications.length) await p.cancel({ notifications: pending.notifications.map((n) => ({ id: n.id })) });
    if (!list.length || (await notifyPermission()) !== 'granted') return;
    await p.schedule({ notifications: list.map((r) => ({ id: r.id, title: r.title, body: r.body, schedule: { at: r.at, allowWhileIdle: true } })) });
  } catch { /* never break play */ }
}

/** The player tapped one of our notifications. */
export function onReminderTap(fn: () => void) {
  if (!native) return;
  ln().then((p) => p.addListener('localNotificationActionPerformed', () => fn())).catch(() => { /* ignore */ });
}
