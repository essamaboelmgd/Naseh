import { getPush, postPushSubscribe, postPushUnsubscribe, unwrap } from '@/lib/api/client';

export const supportsPush = () =>
  typeof window !== 'undefined' &&
  window.isSecureContext &&
  'serviceWorker' in navigator &&
  'PushManager' in window &&
  'Notification' in window;

function applicationKey(value: string) {
  const padded = value + '='.repeat((4 - (value.length % 4)) % 4);
  const decoded = atob(padded.replace(/-/g, '+').replace(/_/g, '/'));
  const bytes = new Uint8Array(decoded.length);
  for (let i = 0; i < decoded.length; i++) bytes[i] = decoded.charCodeAt(i);
  return bytes;
}

export async function currentPush() {
  if (!supportsPush()) return null;
  const registration = await navigator.serviceWorker.getRegistration('/');
  return registration?.pushManager.getSubscription() ?? null;
}

export const pushConfig = () => unwrap(getPush());

export async function enablePush(publicKey: string) {
  const permission = await Notification.requestPermission();
  if (permission !== 'granted')
    throw new Error(
      say(
        'اسمح بالإشعارات من إعدادات المتصفح الأول',
        'Allow notifications in your browser settings first.',
      ),
    );
  const registration = await navigator.serviceWorker.register('/push-sw.js');
  await navigator.serviceWorker.ready;
  const subscription =
    (await registration.pushManager.getSubscription()) ??
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: applicationKey(publicKey),
    }));
  const json = subscription.toJSON();
  if (!json.endpoint || !json.keys?.p256dh || !json.keys.auth)
    throw new Error(say('تعذّر تجهيز الإشعارات', 'Could not set up notifications.'));
  await unwrap(
    postPushSubscribe({
      body: {
        endpoint: json.endpoint,
        keys: { p256dh: json.keys.p256dh, auth: json.keys.auth },
      },
    }),
  );
}

export async function disablePush() {
  const subscription = await currentPush();
  if (!subscription) return;
  try {
    await unwrap(postPushUnsubscribe({ body: { endpoint: subscription.endpoint } }));
  } finally {
    await subscription.unsubscribe();
  }
}
import { say } from '@/lib/i18n/ui-text';
