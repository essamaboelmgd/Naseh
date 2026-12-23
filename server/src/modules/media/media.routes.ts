import { endpoint } from '../../lib/http/endpoint.js';
import {
  receiptMediaBody,
  receiptMediaResult,
  voiceMediaBody,
  voiceMediaResult,
} from './media.schemas.js';
import type { MediaService } from './media.service.js';

const tag = 'Media';

export function mediaEndpoints(media: MediaService) {
  return [
    endpoint({
      method: 'post',
      path: '/media/receipt',
      tag,
      summary: 'Read a receipt photo with AI; the image is processed in memory and never stored',
      access: 'user',
      body: receiptMediaBody,
      response: receiptMediaResult,
      handler: ({ auth, body }) => media.receipt(auth.userId, body),
    }),
    endpoint({
      method: 'post',
      path: '/media/voice',
      tag,
      summary: 'Transcribe a voice note and suggest a transaction; audio is never stored',
      access: 'user',
      body: voiceMediaBody,
      response: voiceMediaResult,
      handler: ({ auth, body }) => media.voice(auth.userId, body),
    }),
  ];
}
