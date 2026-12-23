import { z } from 'zod';
import type { AudioMime } from './media-reader.js';

const ENDPOINT = 'https://api.groq.com/openai/v1/audio/transcriptions';
const TIMEOUT_MS = 20_000;

const EXTENSIONS: Record<AudioMime, string | null> = {
  'audio/wav': 'wav',
  'audio/mp4': 'm4a',
  'audio/ogg': 'ogg',
  'audio/webm': 'webm',
  'audio/aac': null,
};

const answer = z.object({ text: z.string().nullish() });

export function groqSupports(mime: AudioMime): boolean {
  return EXTENSIONS[mime] !== null;
}

/** Builds the multipart body Groq's OpenAI-compatible transcription endpoint expects. */
export function buildGroqForm(audio: Buffer, mime: AudioMime, model: string): FormData {
  const extension = EXTENSIONS[mime];
  if (!extension) throw new Error(`Groq does not accept ${mime}`);
  const form = new FormData();
  form.set('file', new Blob([new Uint8Array(audio)], { type: mime }), `voice.${extension}`);
  form.set('model', model);
  form.set('language', 'ar');
  form.set('response_format', 'json');
  return form;
}

export function parseGroqText(payload: unknown): string {
  return (answer.parse(payload).text ?? '').trim().slice(0, 4000);
}

export interface Transcriber {
  transcribe(audio: Buffer, mime: AudioMime): Promise<string>;
}

export function createGroqTranscriber(
  key: string,
  model = 'whisper-large-v3',
  send: typeof fetch = fetch,
): Transcriber {
  return {
    async transcribe(audio, mime) {
      const response = await send(ENDPOINT, {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}` },
        redirect: 'error',
        signal: AbortSignal.timeout(TIMEOUT_MS),
        body: buildGroqForm(audio, mime, model),
      });
      if (!response.ok) throw new Error(`Groq request failed with ${response.status}`);
      return parseGroqText(await response.json());
    },
  };
}
