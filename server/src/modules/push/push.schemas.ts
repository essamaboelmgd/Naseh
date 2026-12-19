import { z } from 'zod';

const allowedHosts = new Set([
  'fcm.googleapis.com',
  'updates.push.services.mozilla.com',
  'web.push.apple.com',
]);

export function validPushEndpoint(value: string) {
  try {
    const url = new URL(value);
    return (
      url.protocol === 'https:' &&
      allowedHosts.has(url.hostname) &&
      !url.username &&
      !url.password &&
      !url.port &&
      !url.hash &&
      url.pathname !== '/'
    );
  } catch {
    return false;
  }
}

const endpointUrl = z.string().max(2048).refine(validPushEndpoint, 'Unsupported push endpoint');
export const subscribeBody = z.object({
  endpoint: endpointUrl,
  keys: z.object({
    p256dh: z.string().regex(/^[A-Za-z0-9_-]{87}$/),
    auth: z.string().regex(/^[A-Za-z0-9_-]{22}$/),
  }),
});
export const unsubscribeBody = z.object({ endpoint: endpointUrl });
export const pushStatus = z.object({ configured: z.boolean(), publicKey: z.string().nullable() });
export const pushResult = z.object({ enabled: z.boolean() });
export const nativeStatus = z.object({ configured: z.boolean() });
const token = z
  .string()
  .min(20)
  .max(2040)
  .regex(/^[A-Za-z0-9_:.-]+$/);
export const nativeSubscribeBody = z.object({ token, platform: z.enum(['ANDROID', 'IOS']) });
export const nativeUnsubscribeBody = z.object({ token });
