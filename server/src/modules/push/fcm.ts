import { GoogleAuth } from 'google-auth-library';

const SCOPE = 'https://www.googleapis.com/auth/firebase.messaging';

export function createFcmSender(projectId: string) {
  const auth = new GoogleAuth({ scopes: [SCOPE] });
  return async (token: string) => {
    const accessToken = await auth.getAccessToken();
    if (!accessToken) throw new Error('FCM credentials unavailable');
    const response = await fetch(
      `https://fcm.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/messages:send`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: {
            token,
            notification: { title: 'ناصح', body: 'عندك تنبيه جديد' },
            data: { path: '/notifications' },
          },
        }),
        signal: AbortSignal.timeout(10_000),
      },
    );
    if (response.ok) return;
    const payload = (await response.json().catch(() => null)) as {
      error?: { details?: { errorCode?: string }[] };
    } | null;
    if (payload?.error?.details?.some((detail) => detail.errorCode === 'UNREGISTERED')) {
      throw Object.assign(new Error('FCM registration expired'), { expired: true });
    }
    throw new Error('FCM delivery failed');
  };
}
