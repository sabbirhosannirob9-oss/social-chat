import { supabase } from './supabase';
import { getCurrentUser } from './auth';

export type PushPermissionState = NotificationPermission | 'unsupported';

export interface NotificationRouteTarget {
  tab?: 'home' | 'discover' | 'chats' | 'profile' | 'settings';
  peerUserId?: string | null;
}

export function getPushPermissionState(): PushPermissionState {
  if (
    typeof window === 'undefined' ||
    !('Notification' in window) ||
    !('serviceWorker' in navigator) ||
    !('PushManager' in window)
  ) {
    return 'unsupported';
  }
  return Notification.permission;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function getVapidPublicKey(): string | null {
  const key = import.meta.env.VITE_VAPID_PUBLIC_KEY;
  if (typeof key === 'string' && key.trim().length > 0) {
    return key.trim();
  }
  return null;
}

export async function requestNotificationPermission(): Promise<PushPermissionState> {
  const state = getPushPermissionState();
  if (state === 'unsupported' || state !== 'default') {
    return state;
  }
  return await Notification.requestPermission();
}

export async function subscribeToPushNotifications(): Promise<boolean> {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error('Please sign in first.');
  }

  const state = getPushPermissionState();
  if (state === 'unsupported') {
    throw new Error('Push notifications are not supported on this device.');
  }

  const permission =
    state === 'granted' ? 'granted' : await requestNotificationPermission();
  if (permission !== 'granted') {
    return false;
  }

  const vapidPublicKey = getVapidPublicKey();
  if (!vapidPublicKey) {
    throw new Error('Missing VITE_VAPID_PUBLIC_KEY configuration.');
  }

  const registration = await navigator.serviceWorker.ready;
  let subscription = await registration.pushManager.getSubscription();

  if (!subscription) {
    const applicationServerKey = urlBase64ToUint8Array(vapidPublicKey);
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: applicationServerKey as unknown as ArrayBuffer
    });
  }

  const json = subscription.toJSON();
  const endpoint = subscription.endpoint;
  const p256dh = json.keys?.p256dh || '';
  const auth = json.keys?.auth || '';

  if (!endpoint || !p256dh || !auth) {
    throw new Error('Invalid push subscription keys.');
  }

  const { error } = await supabase.from('push_subscriptions').upsert(
    {
      user_id: user.id,
      endpoint,
      p256dh,
      auth,
      user_agent:
        typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 250) : null,
      updated_at: new Date().toISOString()
    },
    { onConflict: 'endpoint' }
  );

  if (error) {
    throw error;
  }

  return true;
}

export async function unsubscribeFromPushNotifications(): Promise<void> {
  const user = await getCurrentUser();

  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    try {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();
      if (subscription) {
        const endpoint = subscription.endpoint;
        await subscription.unsubscribe();
        if (user && endpoint) {
          await supabase
            .from('push_subscriptions')
            .delete()
            .eq('user_id', user.id)
            .eq('endpoint', endpoint);
        }
        return;
      }
    } catch {
      // Fall through to DB cleanup if needed
    }
  }

  if (user) {
    await supabase.from('push_subscriptions').delete().eq('user_id', user.id);
  }
}

export function triggerPushNotificationEdge(payload: {
  recipientUserId: string;
  title: string;
  body: string;
  peerUserId?: string;
  tag?: string;
}): void {
  void supabase.functions
    .invoke('send-push', {
      body: payload
    })
    .catch(() => {
      // Fire-and-forget so chat delivery is never blocked by push failures
    });
}

export function parseNotificationTargetFromUrl(
  urlOrSearch: string = typeof window !== 'undefined' ? window.location.search : ''
): NotificationRouteTarget | null {
  try {
    const params = new URLSearchParams(
      urlOrSearch.startsWith('?') ? urlOrSearch : new URL(urlOrSearch).search
    );
    const peerUserId = params.get('chatWith') || params.get('peerUserId');
    const tab = params.get('tab') as NotificationRouteTarget['tab'] | null;

    if (peerUserId) {
      return { tab: 'chats', peerUserId };
    }
    if (
      tab === 'home' ||
      tab === 'discover' ||
      tab === 'chats' ||
      tab === 'profile' ||
      tab === 'settings'
    ) {
      return { tab };
    }
    return null;
  } catch {
    return null;
  }
}
