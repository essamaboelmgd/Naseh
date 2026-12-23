import { AppError } from '../../lib/errors.js';
import type { AudioMime, ImageMime } from './media-reader.js';

export const MAX_IMAGE_BYTES = 6 * 1024 * 1024;
export const MAX_AUDIO_BYTES = 3 * 1024 * 1024;
export const MAX_AUDIO_SECONDS = 90;

const startsWith = (bytes: Buffer, signature: number[], offset = 0) =>
  signature.every((value, index) => bytes[offset + index] === value);

const ascii = (bytes: Buffer, from: number, to: number) => bytes.toString('latin1', from, to);

/** Identifies the image type from its leading bytes; the client-declared type is never trusted. */
export function sniffImage(bytes: Buffer): ImageMime | null {
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png';
  if (ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

/** Identifies the audio container from its leading bytes. */
export function sniffAudio(bytes: Buffer): AudioMime | null {
  if (ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 12) === 'WAVE') return 'audio/wav';
  if (ascii(bytes, 4, 8) === 'ftyp') return 'audio/mp4';
  if (ascii(bytes, 0, 4) === 'OggS') return 'audio/ogg';
  if (startsWith(bytes, [0x1a, 0x45, 0xdf, 0xa3])) return 'audio/webm';
  if (bytes[0] === 0xff && ((bytes[1] ?? 0) & 0xf6) === 0xf0) return 'audio/aac';
  return null;
}

/** Duration of a canonical PCM WAV file, or null when the header cannot say. */
export function wavSeconds(bytes: Buffer): number | null {
  if (bytes.length < 44) return null;
  const byteRate = bytes.readUInt32LE(28);
  return byteRate > 0 ? (bytes.length - 44) / byteRate : null;
}

export function decodeBase64(value: string, maxBytes: number, label: string): Buffer {
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(value) || value.length % 4 !== 0)
    throw new AppError('VALIDATION_FAILED', `${label} is not valid base64`);
  const bytes = Buffer.from(value, 'base64');
  if (bytes.length === 0 || bytes.length > maxBytes)
    throw new AppError(
      'VALIDATION_FAILED',
      `${label} must be between 1 byte and ${maxBytes} bytes`,
    );
  return bytes;
}
