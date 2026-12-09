import type { DeckNotification } from './notifications';

const STORAGE_KEY_NATIVE_PREF = 'siep_native_notif_enabled_v1';
const STORAGE_KEY_NATIVE_SENT = 'siep_native_notif_sent_v1';

interface ExtendedNotificationOptions extends NotificationOptions {
  renotify?: boolean;
  vibrate?: number[];
}

export function isNativeNotificationEnabled(): boolean {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;
  return localStorage.getItem(STORAGE_KEY_NATIVE_PREF) !== 'false';
}

export function setNativeNotificationEnabled(enabled: boolean) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEY_NATIVE_PREF, enabled ? 'true' : 'false');
}

export async function requestBrowserNotificationPermission(): Promise<NotificationPermission> {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'denied';
  try {
    const permission = await Notification.requestPermission();
    setNativeNotificationEnabled(permission === 'granted');
    return permission;
  } catch (err) {
    console.warn('Error requesting notification permission:', err);
    return 'denied';
  }
}

export function sendNativeNotification(
  title: string,
  options: { body: string; icon?: string; tag?: string; url?: string }
): boolean {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted' || !isNativeNotificationEnabled()) return false;

  const swOptions: ExtendedNotificationOptions = {
    body: options.body,
    icon: options.icon || '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    data: options.url || '/dashboard',
    tag: options.tag,
    renotify: Boolean(options.tag),
    vibrate: [150, 75, 150],
  };

  try {
    // Prefer ServiceWorkerRegistration.showNotification (required on Android/iOS PWA phones)
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker
        .getRegistration()
        .then((reg) => reg || navigator.serviceWorker.ready)
        .then((reg) => {
          if (reg && typeof reg.showNotification === 'function') {
            return reg.showNotification(title, swOptions);
          }
          throw new Error('No active service worker registration');
        })
        .catch(() => {
          try {
            const n = new Notification(title, {
              body: options.body,
              icon: options.icon || '/icons/icon-192.png',
              tag: options.tag,
            });
            n.onclick = () => {
              window.focus();
              if (options.url) window.location.href = options.url;
              n.close();
            };
          } catch {
            // Mobile browsers forbid window.Notification constructor without SW
          }
        });
      return true;
    }

    const n = new Notification(title, {
      body: options.body,
      icon: options.icon || '/icons/icon-192.png',
      tag: options.tag,
    });
    n.onclick = () => {
      window.focus();
      if (options.url) window.location.href = options.url;
      n.close();
    };
    return true;
  } catch (err) {
    console.warn('Failed to dispatch native notification:', err);
    return false;
  }
}

export function dispatchPendingNativeNotifications(list: DeckNotification[]): void {
  if (typeof window === 'undefined' || !isNativeNotificationEnabled()) return;
  if (!('Notification' in window) || Notification.permission !== 'granted') return;

  try {
    const raw = localStorage.getItem(STORAGE_KEY_NATIVE_SENT);
    const sent = new Set<string>(raw ? JSON.parse(raw) : []);
    let changed = false;

    for (const notif of list) {
      if (notif.read || !notif.isPersonalDeck) continue;
      const normalizedTitle = notif.title.replace(/["']/g, '').toLowerCase().trim();
      const dedupeKey = `${notif.type}_${normalizedTitle}`;
      if (sent.has(notif.id) || sent.has(dedupeKey)) continue;

      if (
        notif.type === 'assignment' ||
        notif.type === 'stage_change' ||
        notif.type === 'reminder' ||
        notif.type === 'review_needed' ||
        notif.type === 'meeting' ||
        notif.priority === 'urgent'
      ) {
        sendNativeNotification(notif.title, {
          body: notif.message,
          tag: notif.id,
          url: notif.targetUrl,
        });
        sent.add(notif.id);
        sent.add(dedupeKey);
        changed = true;
      }
    }

    if (changed) {
      localStorage.setItem(STORAGE_KEY_NATIVE_SENT, JSON.stringify(Array.from(sent).slice(-250)));
    }
  } catch {
    // ignore storage errors
  }
}
