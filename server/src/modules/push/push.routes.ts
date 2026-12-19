import { endpoint } from '../../lib/http/endpoint.js';
import {
  nativeStatus,
  nativeSubscribeBody,
  nativeUnsubscribeBody,
  pushResult,
  pushStatus,
  subscribeBody,
  unsubscribeBody,
} from './push.schemas.js';
import type { PushService } from './push.service.js';

export function pushEndpoints(push: PushService) {
  const tag = 'Web push';
  return [
    endpoint({
      method: 'get',
      path: '/push/native',
      tag,
      summary: 'Get native push configuration',
      access: 'user',
      response: nativeStatus,
      handler: () => Promise.resolve(push.nativeStatus()),
    }),
    endpoint({
      method: 'post',
      path: '/push/native/subscribe',
      tag,
      summary: 'Register a native push device',
      access: 'user',
      body: nativeSubscribeBody,
      response: pushResult,
      handler: ({ auth, body }) => push.subscribeNative(auth.userId, body),
    }),
    endpoint({
      method: 'post',
      path: '/push/native/unsubscribe',
      tag,
      summary: 'Remove a native push device',
      access: 'user',
      body: nativeUnsubscribeBody,
      response: pushResult,
      handler: ({ auth, body }) => push.unsubscribeNative(auth.userId, body.token),
    }),
    endpoint({
      method: 'get',
      path: '/push',
      tag,
      summary: 'Get browser push configuration',
      access: 'user',
      response: pushStatus,
      handler: () => Promise.resolve(push.status()),
    }),
    endpoint({
      method: 'post',
      path: '/push/subscribe',
      tag,
      summary: 'Register a browser push subscription',
      access: 'user',
      body: subscribeBody,
      response: pushResult,
      handler: ({ auth, body }) => push.subscribe(auth.userId, body),
    }),
    endpoint({
      method: 'post',
      path: '/push/unsubscribe',
      tag,
      summary: 'Remove a browser push subscription',
      access: 'user',
      body: unsubscribeBody,
      response: pushResult,
      handler: ({ auth, body }) => push.unsubscribe(auth.userId, body.endpoint),
    }),
  ];
}
